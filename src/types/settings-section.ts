export type SettingsSectionHandle = {
  validate: () => Promise<boolean>;
  save: () => Promise<boolean>;
  discard: () => void;
  isDirty: () => boolean;
  isLoading: () => boolean;
};
