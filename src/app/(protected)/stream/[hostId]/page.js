import StreamView from '@/view/stream';

const StreamPage = async ({ params }) => {
  const { hostId } = await params;
  return <StreamView hostId={hostId} />;
}

export default StreamPage;
