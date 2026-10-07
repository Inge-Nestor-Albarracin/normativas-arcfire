import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function useManagedPeople(user) {
  return useQuery({
    queryKey: ['users', 'management', user?.id],
    enabled: user?.role === 'admin',
    queryFn: async () => {
      const users = [];
      let offset = 0;
      while (true) {
        const { data } = await base44.functions.invoke('listManagedPeople', { offset });
        users.push(...data.users);
        if (!data.hasMore) return users;
        offset = data.nextOffset;
      }
    }
  });
}