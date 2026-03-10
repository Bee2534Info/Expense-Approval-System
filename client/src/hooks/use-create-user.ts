import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { User } from "@shared/models/auth";

interface CreateUserInput {
  email: string;
  firstName: string;
  lastName: string;
  role?: string;
  departmentId?: number | null;
}

async function createUser(data: CreateUserInput): Promise<User> {
  const response = await fetch(api.auth.createUser.path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.message || `${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.users.path] });
    },
  });
}
