import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../api/queryKeys';
import { refreshRecommendations } from '../../api/recommendations';

export const useRefreshRecommendations = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshRecommendations,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.myRecommendations,
      }),
  });
};
