import httpClient from '@/lib/httpClient';

export async function getRandomAvailableUser(hostId) {
  if (!hostId) return null;
  const response = await httpClient.get('/api/client/host/getRandomAvailableUser', {
    params: { hostId },
  });
  return response?.data ?? null;
}

