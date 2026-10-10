import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../api/queryKeys';
import { getMyRecommendations } from '../../api/recommendations';

export const useMyRecommendations = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.myRecommendations,
    queryFn: getMyRecommendations,
    enabled,
    staleTime: Infinity,
  });
