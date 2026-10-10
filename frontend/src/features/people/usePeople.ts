import { useQuery } from '@tanstack/react-query';
import { getProfiles } from '../../api/people';
import { queryKeys } from '../../api/queryKeys';

export const usePeople = () =>
  useQuery({
    queryKey: queryKeys.people,
    queryFn: getProfiles,
  });
