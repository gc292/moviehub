import { useMyProfile } from '../profile/useMyProfile';
import { usePageTitle } from '../../usePageTitle';
import LoadError from '../../components/LoadError';
import {
  EmptyInterests,
  GenerateMore,
  GeneratingMessage,
  RecommendationsTable,
} from './RecommendationsStates';
import { useElapsedSeconds } from './useElapsedSeconds';
import { useMyRecommendations } from './useMyRecommendations';
import { useRefreshRecommendations } from './useRefreshRecommendations';

const RecommendationsPage = () => {
  usePageTitle('Recommendations');
  const profileQuery = useMyProfile();
  const profile = profileQuery.data;
  const hasInterests = (profile?.interests ?? []).length > 0 || (profile?.bio ?? '').trim() !== '';
  const recsQuery = useMyRecommendations(hasInterests);
  const refresh = useRefreshRecommendations();
  const seconds = useElapsedSeconds(recsQuery.isFetching || refresh.isPending);

  const renderContent = () => {
    if (profileQuery.isPending) return <GeneratingMessage seconds={0} />;

    if (profileQuery.isError)
      return (
        <LoadError message="Couldn't load your profile" onRetry={() => profileQuery.refetch()} />
      );
    if (!hasInterests) return <EmptyInterests />;
    if (recsQuery.isPending) return <GeneratingMessage seconds={seconds} />;
    if (recsQuery.isError)
      return (
        <LoadError message="Couldn't get recommendations." onRetry={() => recsQuery.refetch()} />
      );
    return (
      <>
        <RecommendationsTable items={recsQuery.data.recommendations} />
        <GenerateMore
          onGenerate={(query) => refresh.mutate(query)}
          isGenerating={refresh.isPending}
          failed={refresh.isError}
        />
      </>
    );
  };
  return (
    <>
      <h1>Recommendations</h1>
      {renderContent()}
    </>
  );
};

export default RecommendationsPage;
