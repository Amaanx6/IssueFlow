import { account, type Account } from "@issueflow/shared";
import { isAxiosError } from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/http";

const key = ["session"];
export function useSession() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      try {
        const response = await http.get("/auth/me", { signal });
        return account.parse(response.data.data);
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) {
          await client.cancelQueries({ predicate: q => q.queryKey[0] !== "session" });
          client.removeQueries({ predicate: q => q.queryKey[0] !== "session" });
          return null;
        }
        throw error;
      }
    },
  });
  async function replace(user: Account | null) {
    await client.cancelQueries();
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
    client.setQueryData(key, user);
  }
  return { query, replace };
}
