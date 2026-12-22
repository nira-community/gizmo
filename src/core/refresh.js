export const REFRESH_COMMAND = {
  name: 'refresh',
  description: 'Check forum posts for missing website entries',
  type: 1,
  default_member_permissions: '0',
  options: [
    {
      type: 3,
      name: 'feature',
      description: 'Choose which forum to refresh',
      required: true,
      choices: [
        {name: 'Projects', value: 'projects'},
        {name: 'Ricelands', value: 'ricelands'},
        {name: 'Both', value: 'both'},
      ],
    },
  ],
};

export function selectedFeatures(features, choice) {
  const names =
    {
      projects: ['preview'],
      ricelands: ['ricelands'],
      both: ['preview', 'ricelands'],
    }[choice] || [];
  return features.filter((feature) => names.includes(feature.name));
}
