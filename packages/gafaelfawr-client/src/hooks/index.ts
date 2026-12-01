/**
 * React hooks for Gafaelfawr API interactions.
 *
 * All hooks support repertoire service discovery for dynamic URL resolution.
 */

export { type UseAdminTokensReturn, useAdminTokens } from './useAdminTokens';
export {
  type UseCreateGitHubProjectReturn,
  useCreateGitHubProject,
} from './useCreateGitHubProject';
export {
  type UseCreateGitHubProjectTemplateReturn,
  useCreateGitHubProjectTemplate,
} from './useCreateGitHubProjectTemplate';
export {
  type UseCreateOidcClientReturn,
  useCreateOidcClient,
} from './useCreateOidcClient';
export {
  type CreateServiceTokenParams,
  type UseCreateServiceTokenReturn,
  useCreateServiceToken,
} from './useCreateServiceToken';
export {
  type CreateTokenParams,
  type UseCreateTokenReturn,
  useCreateToken,
} from './useCreateToken';
export {
  type UseDeleteGitHubProjectReturn,
  useDeleteGitHubProject,
} from './useDeleteGitHubProject';
export {
  type UseDeleteGitHubProjectTemplateReturn,
  useDeleteGitHubProjectTemplate,
} from './useDeleteGitHubProjectTemplate';
export {
  type UseDeleteOidcClientReturn,
  useDeleteOidcClient,
} from './useDeleteOidcClient';
export {
  DELETE_TOKEN_REFETCH_WAIT_MS,
  type UseDeleteTokenReturn,
  useDeleteToken,
} from './useDeleteToken';
export { useGafaelfawrUrl } from './useGafaelfawrUrl';
export {
  type UseGitHubProjectReturn,
  useGitHubProject,
} from './useGitHubProject';
export {
  type UseGitHubProjectsReturn,
  useGitHubProjects,
} from './useGitHubProjects';
export {
  type UseGitHubProjectTemplateReturn,
  useGitHubProjectTemplate,
} from './useGitHubProjectTemplate';
export {
  type UseGitHubProjectTemplatesReturn,
  useGitHubProjectTemplates,
} from './useGitHubProjectTemplates';
export { type UseLoginInfoReturn, useLoginInfo } from './useLoginInfo';
export { type UseOidcClientReturn, useOidcClient } from './useOidcClient';
export { type UseOidcClientsReturn, useOidcClients } from './useOidcClients';
export {
  type UseProvisionGitHubProjectReturn,
  useProvisionGitHubProject,
} from './useProvisionGitHubProject';
export {
  type UseTokenChangeHistoryReturn,
  useTokenChangeHistory,
} from './useTokenChangeHistory';
export { type UseTokenDetailsReturn, useTokenDetails } from './useTokenDetails';
export {
  type UseUpdateGitHubProjectReturn,
  useUpdateGitHubProject,
} from './useUpdateGitHubProject';
export {
  type UseUpdateGitHubProjectTemplateReturn,
  useUpdateGitHubProjectTemplate,
} from './useUpdateGitHubProjectTemplate';
export {
  type UseUpdateOidcClientReturn,
  useUpdateOidcClient,
} from './useUpdateOidcClient';
export { type UseUserInfoReturn, useUserInfo } from './useUserInfo';
export { type UseUserScopesReturn, useUserScopes } from './useUserScopes';
export {
  extractTokenNames,
  type UseUserTokensReturn,
  useUserTokens,
} from './useUserTokens';
