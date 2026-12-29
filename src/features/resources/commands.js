const option = (name, description, type = 3, required = true) => ({
  name,
  description,
  type,
  required,
});
const sub = (name, description, options = []) => ({
  name,
  description,
  type: 1,
  options,
});
const idOption = option('id', 'Short resource ID from /resource list');

export const RESOURCE_COMMAND = {
  name: 'resource',
  description: 'Manage your personal resource notebook',
  type: 1,
  options: [
    sub('add', 'Save a resource link', [
      option('link', 'Resource URL'),
      option('title', 'Optional resource title', 3, false),
    ]),
    sub('list', 'List your saved resources', [
      {...option('page', 'Page number', 4, false), min_value: 1},
    ]),
    sub('remove', 'Remove a resource', [idOption]),
    sub('clear', 'Clear your resource notebook', [
      option('confirm', 'Confirm removal of every saved resource', 5),
    ]),
  ],
};

export const SAVE_RESOURCE_COMMAND = {name: 'Save Resource', type: 3};
export const RESOURCE_COMMANDS = [RESOURCE_COMMAND, SAVE_RESOURCE_COMMAND];
