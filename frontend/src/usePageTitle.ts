import { useEffect } from 'react';

export const usePageTitle = (title: string) => {
  useEffect(() => {
    const newTitle = `${title} · MovieHub`;
    document.title = newTitle;
  }, [title]);
};
