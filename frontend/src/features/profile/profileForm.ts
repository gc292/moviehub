import type { Profile, ProfileUpdateRequest } from '../../api/types';
export type ProfileFormValues = { display_name: string; interests: string; bio: string };

export const toFormValues = (profile: Profile): ProfileFormValues => {
  return {
    display_name: profile.display_name ?? '',
    interests: (profile.interests ?? []).join(', '),
    bio: profile.bio ?? '',
  };
};

export const toUpdateRequest = (values: ProfileFormValues): ProfileUpdateRequest => {
  return {
    display_name: values.display_name.trim(),
    interests: values.interests
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== ''),
    bio: values.bio.trim(),
  };
};
