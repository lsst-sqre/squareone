/**
 * @lsst-sqre/gafaelfawr-client
 *
 * Gafaelfawr authentication API client with TanStack Query integration.
 *
 * This package provides:
 * - Zod schemas for Gafaelfawr API responses
 * - Fetch functions with validation
 * - TanStack Query integration (query options, mutations)
 * - React hooks for convenient data access
 * - Mock data for development and testing
 *
 * @example
 * ```tsx
 * // In a React component
 * import { useUserInfo, useUserTokens } from '@lsst-sqre/gafaelfawr-client/hooks';
 *
 * function MyComponent() {
 *   const { userInfo, isLoggedIn, isLoading } = useUserInfo();
 *   const { tokens } = useUserTokens(userInfo?.username);
 *
 *   if (isLoading) return <div>Loading...</div>;
 *   if (!isLoggedIn) return <div>Please log in</div>;
 *
 *   return <div>You have {tokens?.length ?? 0} tokens</div>;
 * }
 * ```
 */

// =============================================================================
// Schemas and Types
// =============================================================================

export {
  // Types
  type AdminTokenRequest,
  // Schemas
  AdminTokenRequestSchema,
  type CreateTokenRequest,
  CreateTokenRequestSchema,
  type CreateTokenResponse,
  CreateTokenResponseSchema,
  type ErrorResponse,
  ErrorResponseSchema,
  GITHUB_BOT_USERNAME_PATTERN,
  GITHUB_OWNER_PATTERN,
  GITHUB_PROJECT_TEMPLATE_NAME_PATTERN,
  GITHUB_REPOSITORY_PATTERN,
  type GitHubOwner,
  GitHubOwnerSchema,
  type GitHubProject,
  type GitHubProjectCreate,
  GitHubProjectCreateSchema,
  type GitHubProjectProvision,
  GitHubProjectProvisionSchema,
  GitHubProjectSchema,
  type GitHubProjectTemplate,
  type GitHubProjectTemplateCreate,
  GitHubProjectTemplateCreateSchema,
  GitHubProjectTemplateSchema,
  type GitHubProjectTemplateUpdate,
  GitHubProjectTemplateUpdateSchema,
  type GitHubProjectUpdate,
  GitHubProjectUpdateSchema,
  type Group,
  GroupSchema,
  type LoginInfo,
  LoginInfoSchema,
  type NotebookQuota,
  NotebookQuotaSchema,
  type OIDCClient,
  OIDCClientSchema,
  type OIDCClientUpdate,
  OIDCClientUpdateSchema,
  type OIDCClientWithSecret,
  OIDCClientWithSecretSchema,
  type Quota,
  QuotaSchema,
  type Scope,
  ScopeSchema,
  type TapQuota,
  TapQuotaSchema,
  type TokenChangeAction,
  TokenChangeActionSchema,
  type TokenChangeHistoryEntry,
  TokenChangeHistoryEntrySchema,
  type TokenInfo,
  TokenInfoSchema,
  type TokenType,
  TokenTypeSchema,
  type UserInfo,
  UserInfoSchema,
  type ValidationError,
  ValidationErrorSchema,
} from './schemas';

export type {
  AdminTokenFilters,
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
  GitHubProjectFilters,
  GitHubProjectProvisionResult,
  ProvisionGitHubProjectVariables,
  SortOrder,
  TokenHistoryFilters,
  TokenHistoryPage,
  TokenSort,
  UpdateGitHubProjectTemplateVariables,
  UpdateGitHubProjectVariables,
  UpdateOidcClientVariables,
} from './types';

// =============================================================================
// Client Functions
// =============================================================================

export type { AuthRequestInit } from './client';
export {
  createGitHubProject,
  createGitHubProjectTemplate,
  createOidcClient,
  createServiceToken,
  createToken,
  DEFAULT_GAFAELFAWR_URL,
  deleteGitHubProject,
  deleteGitHubProjectTemplate,
  deleteOidcClient,
  deleteToken,
  fetchAdminTokens,
  fetchGitHubProject,
  fetchGitHubProjects,
  fetchGitHubProjectTemplate,
  fetchGitHubProjectTemplates,
  fetchLoginInfo,
  fetchOidcClient,
  fetchOidcClients,
  fetchTokenChangeHistory,
  fetchTokenDetails,
  fetchTokenInfo,
  fetchUserInfo,
  fetchUserTokens,
  getEmptyUserInfo,
  provisionGitHubProject,
  updateGitHubProject,
  updateGitHubProjectTemplate,
  updateOidcClient,
} from './client';

// =============================================================================
// Error Handling
// =============================================================================

export {
  formatValidationError,
  GafaelfawrError,
  type GafaelfawrErrorInfo,
  type GafaelfawrErrorLocation,
  type GafaelfawrErrorModelInfo,
  type GitHubProjectMutationError,
  type GitHubProjectTemplateMutationError,
  getErrorMessageForStatus,
  isOidcNotConfiguredError,
  type OidcClientMutationError,
  OidcNotConfiguredError,
  type TokenCreationError,
  type TokenDeletionError,
  toGafaelfawrErrorInfo,
} from './errors';

// =============================================================================
// Query Keys
// =============================================================================

export { type GafaelfawrQueryKeys, gafaelfawrKeys } from './query-keys';

// =============================================================================
// Query Options (TanStack Query Integration)
// =============================================================================

export type {
  AuthQueryConfig,
  GitHubProjectQueryConfig,
  GitHubProjectTemplateQueryConfig,
  Logger,
  OidcClientQueryConfig,
  UserScopesQueryConfig,
  UserScopesSource,
} from './query-options';
export {
  adminTokensQueryOptions,
  githubProjectQueryOptions,
  githubProjectsQueryOptions,
  githubProjectTemplateQueryOptions,
  githubProjectTemplatesQueryOptions,
  loginInfoQueryOptions,
  oidcClientQueryOptions,
  oidcClientsQueryOptions,
  tokenDetailsQueryOptions,
  tokenHistoryQueryOptions,
  userInfoQueryOptions,
  userScopesQueryOptions,
  userTokensQueryOptions,
} from './query-options';

// =============================================================================
// Mutation Options
// =============================================================================

export {
  createGitHubProjectMutationConfig,
  createGitHubProjectTemplateMutationConfig,
  createOidcClientMutationConfig,
  createServiceTokenMutationConfig,
  createTokenMutationConfig,
  deleteGitHubProjectMutationConfig,
  deleteGitHubProjectTemplateMutationConfig,
  deleteOidcClientMutationConfig,
  deleteTokenMutationConfig,
  provisionGitHubProjectMutationConfig,
  pruneGitHubProjectList,
  pruneGitHubProjectTemplateList,
  replaceGitHubProjectInList,
  replaceGitHubProjectTemplateInList,
  updateGitHubProjectMutationConfig,
  updateGitHubProjectTemplateMutationConfig,
  updateOidcClientMutationConfig,
} from './mutation-options';

// =============================================================================
// Query Helper Classes
// =============================================================================

export {
  createLoginInfoQuery,
  createTokenListQuery,
  createUserInfoQuery,
  LoginInfoQuery,
  TokenListQuery,
  UserInfoQuery,
} from './query';

// =============================================================================
// Mock Data
// =============================================================================

export {
  generateMockToken,
  generateMockTokenKey,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  mockGitHubTokenHistory,
  mockGitHubTokens,
  mockLoginInfo,
  mockOidcClients,
  mockServiceTokens,
  mockTokenDetail,
  mockTokenHistory,
  mockTokens,
  mockUnauthenticatedUserInfo,
  mockUserInfo,
} from './mock-data';

// =============================================================================
// Hooks (re-exported from ./hooks for convenience)
// =============================================================================

export {
  type CreateServiceTokenParams,
  type CreateTokenParams,
  DELETE_TOKEN_REFETCH_WAIT_MS,
  extractTokenNames,
  type UseAdminTokensReturn,
  type UseCreateGitHubProjectReturn,
  type UseCreateGitHubProjectTemplateReturn,
  type UseCreateOidcClientReturn,
  type UseCreateServiceTokenReturn,
  type UseCreateTokenReturn,
  type UseDeleteGitHubProjectReturn,
  type UseDeleteGitHubProjectTemplateReturn,
  type UseDeleteOidcClientReturn,
  type UseDeleteTokenReturn,
  type UseGitHubProjectReturn,
  type UseGitHubProjectsReturn,
  type UseGitHubProjectTemplateReturn,
  type UseGitHubProjectTemplatesReturn,
  type UseLoginInfoReturn,
  type UseOidcClientReturn,
  type UseOidcClientsReturn,
  type UseProvisionGitHubProjectReturn,
  type UseTokenChangeHistoryReturn,
  type UseTokenDetailsReturn,
  type UseUpdateGitHubProjectReturn,
  type UseUpdateGitHubProjectTemplateReturn,
  type UseUpdateOidcClientReturn,
  type UseUserInfoReturn,
  type UseUserScopesReturn,
  type UseUserTokensReturn,
  useAdminTokens,
  useCreateGitHubProject,
  useCreateGitHubProjectTemplate,
  useCreateOidcClient,
  useCreateServiceToken,
  useCreateToken,
  useDeleteGitHubProject,
  useDeleteGitHubProjectTemplate,
  useDeleteOidcClient,
  useDeleteToken,
  useGafaelfawrUrl,
  useGitHubProject,
  useGitHubProjects,
  useGitHubProjectTemplate,
  useGitHubProjectTemplates,
  useLoginInfo,
  useOidcClient,
  useOidcClients,
  useProvisionGitHubProject,
  useTokenChangeHistory,
  useTokenDetails,
  useUpdateGitHubProject,
  useUpdateGitHubProjectTemplate,
  useUpdateOidcClient,
  useUserInfo,
  useUserScopes,
  useUserTokens,
} from './hooks';
