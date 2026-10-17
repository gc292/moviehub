import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMyProfile } from '../../api/profile';
import { queryKeys } from '../../api/queryKeys';

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: async () => {
      // backend drops the cached recs on PUT /me; refetch regenerates them
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
      await queryClient.invalidateQueries({ queryKey: queryKeys.myRecommendations });
    },
  });
};
