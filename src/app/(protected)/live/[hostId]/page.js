
import LiveView from '@/view/live';

 const LivePage = async ({ params }) => {
  const { hostId } = await params;
  return <LiveView hostId={hostId} type="real" />;
}

export default LivePage;
