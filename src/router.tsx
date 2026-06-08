import { MutationCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  let queryClient: QueryClient;
  const mutationCache = new MutationCache({
    onSuccess: () => queryClient.invalidateQueries(),
  });
  queryClient = new QueryClient({ mutationCache });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
