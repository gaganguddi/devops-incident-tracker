import { useEffect, useState } from 'react';
import { userApi } from '../api/client';

// Team members, for the Assignee dropdown.
export function useUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    userApi
      .list(controller.signal)
      .then((result) => setUsers(result.data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, []);

  return { users, error };
}
