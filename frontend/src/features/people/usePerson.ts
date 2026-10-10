import { useQuery } from '@tanstack/react-query';
import { getProfile } from '../../api/people';
import { queryKeys } from '../../api/queryKeys';

export const usePerson = (id: number, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.person(id),
    queryFn: () => getProfile(id),
    enabled,
  });
