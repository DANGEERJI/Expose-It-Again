import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getStatesSummary } from "@/lib/api/states";
import type { StateSummary } from "@/lib/types";

export function useStatesSummary() {
  const query = useQuery<StateSummary[], Error>({
    queryKey: queryKeys.states,
    queryFn: getStatesSummary,
    staleTime: 60 * 1000, // 60 seconds matching server cache
  });

  const countsByCode: Record<string, number> = {};
  if (query.data) {
    for (const state of query.data) {
      countsByCode[state.code] = state.postCount;
    }
  }

  return {
    ...query,
    states: query.data ?? [],
    countsByCode,
  };
}

