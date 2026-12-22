import {config} from '../../core/config.js';
import {sync} from './sync.js';

export const preview = {
  name: 'preview',
  forumId: config.forumId,
  branchPrefix: 'preview/',
  sync,
};
