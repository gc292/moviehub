import { useEffect } from 'react';

export const usePageTitle = (title: string) => {
  useEffect(() => {
    const newTitle = `${title} · g22 movies`;
    document.title = newTitle;
  }, [title]);
};
