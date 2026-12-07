"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getProactiveSends, setProactiveSends, type ProactiveSendsChange } from "./api";

export const PROACTIVE_SENDS_QUERY_KEY = ["settings", "proactive-sends"] as const;

/** Estado do kill switch: sempre relido (sem cache longo), é controle de segurança. */
export function useProactiveSends(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PROACTIVE_SENDS_QUERY_KEY,
    queryFn: getProactiveSends,
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const change = useMutation({
    mutationFn: (input: ProactiveSendsChange) => setProactiveSends(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: PROACTIVE_SENDS_QUERY_KEY }),
  });
  return {
    state: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    change,
  };
}
