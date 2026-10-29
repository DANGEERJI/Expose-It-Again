import api from "@/lib/axios";
import type { StateSummaryResponse } from "@/lib/types";

export async function getStatesSummary(): Promise<StateSummaryResponse[]> {
  const response = await api.get<StateSummaryResponse[]>("/states");
  return response.data;
}

