export const queryKeys = {
  myProfile: ['profile', 'me'] as const,
  myRecommendations: ['recommendations', 'me'] as const,
  people: ['profiles', 'list'] as const,
  person: (id: number) => ['profiles', id] as const,
};
