import {discord} from '../src/core/discord-api.js';
import {
  isResourceMention,
  saveMentionedResources,
} from '../src/features/resources/index.js';
import {notebookQueue} from '../src/features/resources/queue.js';
import {notebookCommand, notebookState} from './notebook.mjs';

const GATEWAY = 'wss://gateway.discord.gg';
const INTENTS = (1 << 9) | (1 << 15);
const CONNECTION_TIMEOUT_MS = 120_000;
const RETRY_DELAY_MS = 300_000;

export class ResourceGateway {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.socket = null;
    this.sequence = null;
    this.session = null;
    this.botId = null;
    this.ready = false;
    this.heartbeat = null;
    this.lastActivity = 0;
    this.awaitingAck = false;
    this.retryAt = 0;
    this.enqueue = notebookQueue();
  }

  async fetch(request) {
    if (new URL(request.url).pathname === '/notebook') {
      const payload = await request.json();
      const result = await this.enqueue(payload.guild, payload.user, () =>
        notebookCommand(this.ctx.storage, this.env.STATE, payload),
      );
      return Response.json(result);
    }
    if (this.socket && Date.now() - this.lastActivity > CONNECTION_TIMEOUT_MS) {
      this.disconnect();
    }
    if (!this.socket && Date.now() >= this.retryAt) {
      this.connect();
    }
    return Response.json({
      connected: Boolean(this.socket),
      ready: this.ready,
    });
  }

  connect() {
    const url = new URL(this.session?.url || GATEWAY);
    url.searchParams.set('v', '10');
    url.searchParams.set('encoding', 'json');
    const socket = new WebSocket(url.toString());
    this.socket = socket;
    this.lastActivity = Date.now();
    socket.addEventListener('open', () => {
      if (this.socket !== socket) {
        socket.close(4000, 'Reconnect');
      }
    });
    socket.addEventListener('message', (event) => {
      if (this.socket !== socket) {
        return;
      }
      this.lastActivity = Date.now();
      try {
        this.handle(JSON.parse(event.data));
      } catch (error) {
        console.error('Resource gateway packet:', error.name);
        this.disconnect();
      }
    });
    socket.addEventListener('close', (event) => {
      if (this.socket !== socket) {
        return;
      }
      console.log('Resource gateway disconnected:', event.code);
      if (
        [4004, 4007, 4009, 4010, 4011, 4012, 4013, 4014].includes(event.code)
      ) {
        this.session = null;
        this.sequence = null;
      }
      if ([4004, 4010, 4011, 4012, 4013, 4014].includes(event.code)) {
        this.retryAt = Date.now() + RETRY_DELAY_MS;
      }
      this.disconnect();
    });
    socket.addEventListener('error', () => {
      if (this.socket === socket) {
        this.disconnect();
      }
    });
  }

  disconnect() {
    clearTimeout(this.heartbeat);
    this.heartbeat = null;
    this.awaitingAck = false;
    this.ready = false;
    const socket = this.socket;
    this.socket = null;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.close(4000, 'Reconnect');
    }
  }

  send(op, data) {
    this.socket.send(JSON.stringify({op, d: data}));
  }

  scheduleHeartbeat(interval, delay) {
    this.heartbeat = setTimeout(() => {
      if (this.socket?.readyState !== WebSocket.OPEN) {
        this.disconnect();
        return;
      }
      if (this.awaitingAck) {
        this.disconnect();
        return;
      }
      try {
        this.sendHeartbeat();
        this.scheduleHeartbeat(interval, interval);
      } catch (error) {
        console.error('Resource gateway heartbeat:', error.name);
        this.disconnect();
      }
    }, delay);
  }

  sendHeartbeat() {
    this.send(1, this.sequence);
    this.awaitingAck = true;
  }

  handle(packet) {
    if (packet.s !== null && packet.s !== undefined) {
      this.sequence = packet.s;
    }
    switch (packet.op) {
      case 10: {
        const interval = packet.d.heartbeat_interval;
        this.scheduleHeartbeat(interval, Math.random() * interval);
        const token = this.env.DISCORD_TOKEN.trim();
        if (this.session && this.sequence !== null) {
          this.send(6, {
            token,
            session_id: this.session.id,
            seq: this.sequence,
          });
        } else {
          this.send(2, {
            token,
            intents: INTENTS,
            properties: {os: 'linux', browser: 'gizmo', device: 'gizmo'},
          });
        }
        break;
      }
      case 11:
        this.awaitingAck = false;
        break;
      case 1:
        this.sendHeartbeat();
        break;
      case 7:
        this.disconnect();
        break;
      case 9:
        if (!packet.d) {
          this.session = null;
          this.sequence = null;
        }
        this.disconnect();
        break;
      case 0:
        this.dispatch(packet.t, packet.d);
        break;
      default:
        break;
    }
  }

  dispatch(type, data) {
    if (type === 'READY') {
      this.botId = data.user.id;
      this.session = {id: data.session_id, url: data.resume_gateway_url};
      this.ready = true;
      console.log('Resource gateway ready');
    } else if (type === 'RESUMED') {
      this.ready = true;
      console.log('Resource gateway resumed');
    } else if (
      type === 'MESSAGE_CREATE' &&
      data.guild_id &&
      !data.author?.bot &&
      this.botId &&
      isResourceMention(data, this.botId)
    ) {
      this.ctx.waitUntil(
        this.saveMessage(data).catch((error) =>
          console.error('Resource mention failed:', error.name),
        ),
      );
    }
  }

  async saveMessage(message) {
    const reference = message.message_reference;
    const getReference = reference?.message_id
      ? async () =>
          message.referenced_message ||
          discord(
            this.env,
            '/channels/' +
              reference.channel_id +
              '/messages/' +
              reference.message_id,
          )
      : null;
    let content;
    try {
      content = await this.enqueue(
        message.guild_id,
        message.author.id,
        async () => {
          const state = await notebookState(
            this.ctx.storage,
            this.env.STATE,
            message.guild_id,
            message.author.id,
          );
          return saveMentionedResources(
            state,
            message.guild_id,
            message.author.id,
            message,
            getReference,
          );
        },
      );
    } catch (error) {
      console.error('Resource mention:', error.name);
      content =
        'Could not save the resource. ' +
        'Try Save Resource on the original message.';
    }
    await discord(this.env, '/channels/' + message.channel_id + '/messages', {
      content,
      message_reference: {message_id: message.id, fail_if_not_exists: false},
      allowed_mentions: {parse: [], replied_user: false},
    });
  }
}
