import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMyProfile } from '../../api/profile';
import { queryKeys } from '../../api/queryKeys';

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.myProfile,
      }),
  });
};
