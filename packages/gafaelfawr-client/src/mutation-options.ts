/**
 * TanStack Query mutation configurations for Gafaelfawr.
 *
 * These are used with useMutation to handle token creation and deletion.
 */
import type { InfiniteData } from '@tanstack/react-query';

import {
  createGitHubProject,
  createGitHubProjectTemplate,
  createOidcClient,
  createServiceToken,
  createToken,
  deleteGitHubProject,
  deleteGitHubProjectTemplate,
  deleteOidcClient,
  deleteToken,
  provisionGitHubProject,
  updateGitHubProject,
  updateGitHubProjectTemplate,
  updateOidcClient,
} from './client';
import { gafaelfawrKeys } from './query-keys';
import type {
  AdminTokenRequest,
  CreateTokenResponse,
  GitHubProject,
  GitHubProjectTemplate,
  OIDCClient,
  OIDCClientWithSecret,
  TokenInfo,
} from './schemas';
import type {
  AdminTokenListPage,
  CreateGitHubProjectTemplateVariables,
  CreateGitHubProjectVariables,
  CreateOidcClientVariables,
  CreateServiceTokenVariables,
  CreateTokenVariables,
  DeleteGitHubProjectTemplateVariables,
  DeleteGitHubProjectVariables,
  DeleteOidcClientVariables,
  DeleteTokenVariables,
  GitHubProjectProvisionResult,
  ProvisionGitHubProjectVariables,
  UpdateGitHubProjectTemplateVariables,
  UpdateGitHubProjectVariables,
  UpdateOidcClientVariables,
} from './types';

/**
 * Mutation options for creating a new token.
 *
 * Usage with useMutation:
 * ```ts
 * const mutation = useMutation(createTokenMutationOptions(queryClient));
 * mutation.mutate({ username, tokenName, scopes, expires, csrfToken, baseUrl });
 * ```
 */
export const createTokenMutationConfig = {
  mutationFn: async (
    variables: CreateTokenVariables
  ): Promise<CreateTokenResponse> => {
    const { username, tokenName, scopes, expires, csrfToken, baseUrl } =
      variables;

    // Convert Date to epoch seconds for API
    const expiresEpoch = expires ? Math.floor(expires.getTime() / 1000) : null;

    return createToken(
      username,
      {
        token_name: tokenName,
        scopes,
        expires: expiresEpoch,
      },
      csrfToken,
      baseUrl
    );
  },

  /**
   * Returns mutation keys to invalidate on success.
   * The caller should use these to invalidate the query cache.
   */
  getInvalidateKeys: (username: string) => [
    gafaelfawrKeys.tokensList(username),
    gafaelfawrKeys.tokenHistory(),
  ],
};

/**
 * Mutation options for creating a new service token via the admin endpoint.
 *
 * Mirrors {@link createTokenMutationConfig} but targets the admin
 * `POST {base}/tokens` route (the bot username travels in the body) and forwards
 * optional identity metadata for the bot user. On success, the bot user's token
 * list and every admin token listing need invalidating, so the new token shows
 * up in the service-token list; the admin's own token history is unaffected.
 *
 * Usage with useMutation:
 * ```ts
 * const mutation = useMutation({
 *   mutationFn: createServiceTokenMutationConfig.mutationFn,
 * });
 * mutation.mutate({ username, scopes, expires, csrfToken, baseUrl });
 * ```
 */
export const createServiceTokenMutationConfig = {
  mutationFn: async (
    variables: CreateServiceTokenVariables
  ): Promise<CreateTokenResponse> => {
    const {
      username,
      scopes,
      expires,
      name,
      email,
      uid,
      gid,
      groups,
      csrfToken,
      baseUrl,
    } = variables;

    // Convert Date to epoch seconds for API
    const expiresEpoch = expires ? Math.floor(expires.getTime() / 1000) : null;

    const request: AdminTokenRequest = {
      username,
      token_type: 'service',
      scopes,
      expires: expiresEpoch,
      // Only forward optional metadata that was explicitly supplied.
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(uid !== undefined ? { uid } : {}),
      ...(gid !== undefined ? { gid } : {}),
      ...(groups !== undefined ? { groups } : {}),
    };

    return createServiceToken(request, csrfToken, baseUrl);
  },

  /**
   * Returns mutation keys to invalidate on success.
   * The caller should use these to invalidate the query cache.
   *
   * The admin token listings are named by their root key, which covers every
   * listing whatever its filters, since the new token may belong in any of
   * them.
   */
  getInvalidateKeys: (username: string) => [
    gafaelfawrKeys.tokensList(username),
    gafaelfawrKeys.adminTokens(),
  ],
};

/**
 * Mutation options for deleting (revoking) a token.
 *
 * The token may be the caller's own or, for a token admin, another user's (an
 * admin revoking a bot's service token from the admin token listing), so a
 * successful delete refreshes the owner's token list and every admin token
 * listing alike.
 *
 * Usage with useMutation:
 * ```ts
 * const mutation = useMutation(deleteTokenMutationOptions(queryClient));
 * mutation.mutate({ username, tokenKey, csrfToken, baseUrl });
 * ```
 */
export const deleteTokenMutationConfig = {
  mutationFn: async (variables: DeleteTokenVariables): Promise<void> => {
    const { username, tokenKey, csrfToken, baseUrl } = variables;
    return deleteToken(username, tokenKey, csrfToken, baseUrl);
  },

  /**
   * Returns mutation keys to invalidate on success.
   * The caller should use these to invalidate the query cache.
   *
   * The admin token listings are named by their root key, which covers every
   * listing whatever its filters, since the deleted token may appear in any of
   * them.
   */
  getInvalidateKeys: (username: string, tokenKey: string) => [
    gafaelfawrKeys.tokensList(username),
    gafaelfawrKeys.tokenDetail(username, tokenKey),
    gafaelfawrKeys.tokenHistory(),
    gafaelfawrKeys.adminTokens(),
  ],

  /**
   * Returns query keys to remove from cache on success.
   * Used for removing the deleted token's detail from cache.
   */
  getRemoveKeys: (username: string, tokenKey: string) => [
    gafaelfawrKeys.tokenDetail(username, tokenKey),
  ],
};

/**
 * Whether `token` is the one a delete of `username`'s `tokenKey` revoked.
 * Both are compared, as the `DELETE` names both.
 */
function isNamedToken(
  token: TokenInfo,
  username: string,
  tokenKey: string
): boolean {
  return token.username === username && token.token === tokenKey;
}

/**
 * An admin token listing as TanStack Query caches it: the pages loaded so far
 * and the cursors that fetched them.
 */
type AdminTokenListing = InfiniteData<AdminTokenListPage, string | null>;

/** Whether cached `data` has an infinite listing's shape, `{ pages: [...] }`. */
function isAdminTokenListing(data: unknown): data is AdminTokenListing {
  return (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as { pages?: unknown }).pages)
  );
}

/**
 * A cached admin token listing (`gafaelfawrKeys.adminTokensList`) without the
 * token a successful delete of `username`'s `tokenKey` revoked, for
 * `queryClient.setQueriesData` on {@link gafaelfawrKeys.adminTokens}.
 *
 * The token leaves the page holding it, and every page's known `totalCount`
 * drops by one, never below zero, since a listing reads its total from its
 * newest page. The pages, their cursors, and the page params are kept as they
 * are, even a page left empty, so the refetch that follows re-requests the
 * same pages and a "Load more" still asks for the page after them; the count
 * then reads one short of a full page ("49 of 52") until that refetch lands.
 *
 * Returns `undefined`, which TanStack Query takes as "leave the query alone",
 * when there is nothing to change: no data, data not shaped like an infinite
 * listing, or a listing without the token. Any write would reset the query's
 * `error`, so a listing the delete does not touch keeps its data and error.
 *
 * Apply it only once Gafaelfawr has confirmed the delete: it is not an
 * optimistic update, and has nothing to roll back.
 */
export function pruneAdminTokenListing(
  data: unknown,
  username: string,
  tokenKey: string
): AdminTokenListing | undefined {
  if (
    !isAdminTokenListing(data) ||
    !data.pages.some((page) =>
      page.tokens.some((token) => isNamedToken(token, username, tokenKey))
    )
  ) {
    return undefined;
  }
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      tokens: page.tokens.filter(
        (token) => !isNamedToken(token, username, tokenKey)
      ),
      totalCount:
        page.totalCount === null ? null : Math.max(0, page.totalCount - 1),
    })),
  };
}

/**
 * A user's cached token list (`gafaelfawrKeys.tokensList`) without the token
 * a successful delete of `username`'s `tokenKey` revoked, for
 * `queryClient.setQueryData`.
 *
 * Returns `undefined`, leaving the query alone, when there is no list or it
 * does not hold the token. Like {@link pruneAdminTokenListing}, apply it only
 * once Gafaelfawr has confirmed the delete.
 */
export function pruneTokenList(
  data: unknown,
  username: string,
  tokenKey: string
): TokenInfo[] | undefined {
  if (
    !Array.isArray(data) ||
    !data.some((token: TokenInfo) => isNamedToken(token, username, tokenKey))
  ) {
    return undefined;
  }
  return data.filter(
    (token: TokenInfo) => !isNamedToken(token, username, tokenKey)
  );
}

/**
 * Mutation options for registering a new OpenID Connect client.
 *
 * The resolved value carries the one-time `client_secret`; callers must show it
 * to the operator immediately, since Gafaelfawr never discloses it again and
 * has no rotate endpoint.
 */
export const createOidcClientMutationConfig = {
  mutationFn: async (
    variables: CreateOidcClientVariables
  ): Promise<OIDCClientWithSecret> => {
    const { request, csrfToken, baseUrl } = variables;
    return createOidcClient(request, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success: the deployment's client list. */
  getInvalidateKeys: (baseUrl: string) => [gafaelfawrKeys.oidcClients(baseUrl)],
};

/**
 * Mutation options for updating an OpenID Connect client.
 *
 * Invalidates both the list and this client's detail entry, since the detail
 * key is a sibling of the list key rather than a child of it.
 */
export const updateOidcClientMutationConfig = {
  mutationFn: async (
    variables: UpdateOidcClientVariables
  ): Promise<OIDCClient> => {
    const { clientId, request, csrfToken, baseUrl } = variables;
    return updateOidcClient(clientId, request, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string, clientId: string) => [
    gafaelfawrKeys.oidcClients(baseUrl),
    gafaelfawrKeys.oidcClient(baseUrl, clientId),
  ],
};

/**
 * Mutation options for deleting an OpenID Connect client.
 *
 * The deleted client's detail entry is removed rather than invalidated — a
 * refetch would only 404 — while the list is invalidated so it refetches.
 */
export const deleteOidcClientMutationConfig = {
  mutationFn: async (variables: DeleteOidcClientVariables): Promise<void> => {
    const { clientId, csrfToken, baseUrl } = variables;
    return deleteOidcClient(clientId, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string) => [gafaelfawrKeys.oidcClients(baseUrl)],

  /** Query keys to drop from the cache on success. */
  getRemoveKeys: (baseUrl: string, clientId: string) => [
    gafaelfawrKeys.oidcClient(baseUrl, clientId),
  ],
};

/**
 * Mutation options for registering a GitHub project directly.
 *
 * On success the deployment's project listings (every filter combination) are
 * invalidated, since the new project may belong in any of them, along with
 * the new project's detail entry.
 */
export const createGitHubProjectMutationConfig = {
  mutationFn: async (
    variables: CreateGitHubProjectVariables
  ): Promise<GitHubProject> => {
    const { request, csrfToken, baseUrl } = variables;
    return createGitHubProject(request, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success, given the created project's id. */
  getInvalidateKeys: (baseUrl: string, projectId: number) => [
    gafaelfawrKeys.githubProjects(baseUrl),
    gafaelfawrKeys.githubProject(baseUrl, projectId),
  ],
};

/**
 * Mutation options for changing a GitHub project (including disabling and
 * enabling it).
 *
 * Invalidates every project listing and the project's detail entry, which is
 * a sibling of the listing keys rather than a child. The same keys are
 * invalidated when Gafaelfawr answers 404, which means the project is gone
 * (or token exchange is not enabled): the refetches then drop it from the
 * listings and show a detail page as not found.
 */
export const updateGitHubProjectMutationConfig = {
  mutationFn: async (
    variables: UpdateGitHubProjectVariables
  ): Promise<GitHubProject> => {
    const { projectId, patch, csrfToken, baseUrl } = variables;
    return updateGitHubProject(projectId, patch, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string, projectId: number) => [
    gafaelfawrKeys.githubProjects(baseUrl),
    gafaelfawrKeys.githubProject(baseUrl, projectId),
  ],
};

/**
 * A cached GitHub project listing (`gafaelfawrKeys.githubProjectsList`) with
 * the project a successful update returned in place of its old entry, for
 * `queryClient.setQueriesData` on {@link gafaelfawrKeys.githubProjects}.
 *
 * Returns `undefined`, which TanStack Query takes as "leave the query alone",
 * when the data is not a listing or does not hold the project. As with
 * {@link pruneGitHubProjectList}, apply it only with Gafaelfawr's response,
 * and before invalidating: writing a query's data clears its invalidation. A
 * filtered listing may briefly hold a project that no longer matches its
 * filter, until the invalidation's refetch lands.
 */
export function replaceGitHubProjectInList(
  data: unknown,
  updated: GitHubProject
): GitHubProject[] | undefined {
  if (
    !Array.isArray(data) ||
    !data.some((project: GitHubProject) => project.id === updated.id)
  ) {
    return undefined;
  }
  return data.map((project: GitHubProject) =>
    project.id === updated.id ? updated : project
  );
}

/**
 * Mutation options for deleting a GitHub project.
 *
 * The deleted project's detail entry is removed rather than invalidated (a
 * refetch would only 404), and the listings are invalidated so they refetch.
 * Pair it with {@link pruneGitHubProjectList} so the listings drop the
 * project as soon as the delete succeeds.
 */
export const deleteGitHubProjectMutationConfig = {
  mutationFn: async (
    variables: DeleteGitHubProjectVariables
  ): Promise<void> => {
    const { projectId, csrfToken, baseUrl } = variables;
    return deleteGitHubProject(projectId, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string) => [
    gafaelfawrKeys.githubProjects(baseUrl),
  ],

  /** Query keys to drop from the cache on success. */
  getRemoveKeys: (baseUrl: string, projectId: number) => [
    gafaelfawrKeys.githubProject(baseUrl, projectId),
  ],

  /**
   * Query keys to invalidate when Gafaelfawr answers 404: the listings and
   * the project's detail entry. The project is gone (deleted elsewhere), or
   * token exchange is not enabled, so the listings are refetched rather than
   * pruned: the refetch drops the project or shows why there is none. The
   * detail entry is invalidated rather than removed, so a detail page still
   * showing the project refetches it into its not-found state.
   */
  getNotFoundInvalidateKeys: (baseUrl: string, projectId: number) => [
    gafaelfawrKeys.githubProjects(baseUrl),
    gafaelfawrKeys.githubProject(baseUrl, projectId),
  ],
};

/**
 * A cached GitHub project listing (`gafaelfawrKeys.githubProjectsList`)
 * without the project a successful delete removed, for
 * `queryClient.setQueriesData` on {@link gafaelfawrKeys.githubProjects}.
 *
 * Returns `undefined`, which TanStack Query takes as "leave the query alone",
 * when the data is not a listing or does not hold the project, so an
 * untouched listing keeps its data and error. Like
 * {@link pruneAdminTokenListing}, apply it only once Gafaelfawr has confirmed
 * the delete, and before invalidating: writing a query's data clears its
 * invalidation.
 */
export function pruneGitHubProjectList(
  data: unknown,
  projectId: number
): GitHubProject[] | undefined {
  if (
    !Array.isArray(data) ||
    !data.some((project: GitHubProject) => project.id === projectId)
  ) {
    return undefined;
  }
  return data.filter((project: GitHubProject) => project.id !== projectId);
}

/**
 * Mutation options for provisioning a GitHub project from a template.
 *
 * Resolves with the project and whether Gafaelfawr created it (201) or
 * returned the one already provisioned for the repository (200). Either way
 * the project listings and the project's detail entry are invalidated, as for
 * any project mutation; templates are unchanged by provisioning.
 */
export const provisionGitHubProjectMutationConfig = {
  mutationFn: async (
    variables: ProvisionGitHubProjectVariables
  ): Promise<GitHubProjectProvisionResult> => {
    const { templateName, request, csrfToken, baseUrl } = variables;
    return provisionGitHubProject(templateName, request, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success, given the project's id. */
  getInvalidateKeys: (baseUrl: string, projectId: number) => [
    gafaelfawrKeys.githubProjects(baseUrl),
    gafaelfawrKeys.githubProject(baseUrl, projectId),
  ],
};

/**
 * Mutation options for creating a GitHub project template.
 *
 * On success the deployment's template listing and the new template's detail
 * entry are invalidated.
 */
export const createGitHubProjectTemplateMutationConfig = {
  mutationFn: async (
    variables: CreateGitHubProjectTemplateVariables
  ): Promise<GitHubProjectTemplate> => {
    const { request, csrfToken, baseUrl } = variables;
    return createGitHubProjectTemplate(request, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success, given the template's name. */
  getInvalidateKeys: (baseUrl: string, name: string) => [
    gafaelfawrKeys.githubProjectTemplates(baseUrl),
    gafaelfawrKeys.githubProjectTemplate(baseUrl, name),
  ],
};

/**
 * Mutation options for changing a GitHub project template (including
 * disabling and enabling it).
 *
 * Invalidates the template listing and the template's detail entry. Projects
 * already provisioned from the template are unaffected by the change, so the
 * project queries are left alone. The same keys are invalidated when
 * Gafaelfawr answers 404, which means the template is gone (or token exchange
 * is not enabled): the refetches then drop it from the listing and show a
 * detail page as not found.
 */
export const updateGitHubProjectTemplateMutationConfig = {
  mutationFn: async (
    variables: UpdateGitHubProjectTemplateVariables
  ): Promise<GitHubProjectTemplate> => {
    const { name, patch, csrfToken, baseUrl } = variables;
    return updateGitHubProjectTemplate(name, patch, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string, name: string) => [
    gafaelfawrKeys.githubProjectTemplates(baseUrl),
    gafaelfawrKeys.githubProjectTemplate(baseUrl, name),
  ],
};

/**
 * A cached GitHub project template listing
 * (`gafaelfawrKeys.githubProjectTemplates`) with the template a successful
 * update returned in place of its old entry, for `queryClient.setQueriesData`.
 *
 * Returns `undefined` ("leave the query alone") when the data is not a
 * listing or does not hold the template. As with
 * {@link replaceGitHubProjectInList}, apply it only with Gafaelfawr's
 * response, and before invalidating: writing a query's data clears its
 * invalidation.
 */
export function replaceGitHubProjectTemplateInList(
  data: unknown,
  updated: GitHubProjectTemplate
): GitHubProjectTemplate[] | undefined {
  if (
    !Array.isArray(data) ||
    !data.some(
      (template: GitHubProjectTemplate) => template.name === updated.name
    )
  ) {
    return undefined;
  }
  return data.map((template: GitHubProjectTemplate) =>
    template.name === updated.name ? updated : template
  );
}

/**
 * Mutation options for deleting a GitHub project template.
 *
 * The deleted template's detail entry is removed rather than invalidated (a
 * refetch would only 404), and the listing is invalidated so it refetches.
 * Pair it with {@link pruneGitHubProjectTemplateList} so the listing drops
 * the template as soon as the delete succeeds.
 */
export const deleteGitHubProjectTemplateMutationConfig = {
  mutationFn: async (
    variables: DeleteGitHubProjectTemplateVariables
  ): Promise<void> => {
    const { name, csrfToken, baseUrl } = variables;
    return deleteGitHubProjectTemplate(name, csrfToken, baseUrl);
  },

  /** Query keys to invalidate on success. */
  getInvalidateKeys: (baseUrl: string) => [
    gafaelfawrKeys.githubProjectTemplates(baseUrl),
  ],

  /** Query keys to drop from the cache on success. */
  getRemoveKeys: (baseUrl: string, name: string) => [
    gafaelfawrKeys.githubProjectTemplate(baseUrl, name),
  ],

  /**
   * Query keys to invalidate when Gafaelfawr answers 404: the listing and the
   * template's detail entry, refetched rather than pruned or removed, as for
   * {@link deleteGitHubProjectMutationConfig}'s.
   */
  getNotFoundInvalidateKeys: (baseUrl: string, name: string) => [
    gafaelfawrKeys.githubProjectTemplates(baseUrl),
    gafaelfawrKeys.githubProjectTemplate(baseUrl, name),
  ],
};

/**
 * A cached GitHub project template listing
 * (`gafaelfawrKeys.githubProjectTemplates`) without the template a successful
 * delete removed, for `queryClient.setQueriesData`.
 *
 * Returns `undefined` ("leave the query alone") when the data is not a
 * listing or does not hold the template. As with
 * {@link pruneGitHubProjectList}, apply it only once Gafaelfawr has confirmed
 * the delete, and before invalidating.
 */
export function pruneGitHubProjectTemplateList(
  data: unknown,
  name: string
): GitHubProjectTemplate[] | undefined {
  if (
    !Array.isArray(data) ||
    !data.some((template: GitHubProjectTemplate) => template.name === name)
  ) {
    return undefined;
  }
  return data.filter(
    (template: GitHubProjectTemplate) => template.name !== name
  );
}
