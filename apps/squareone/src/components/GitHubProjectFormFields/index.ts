/*
 * The fields the GitHub project and template forms share, with the same
 * controls and rules: a template fixes them for every project provisioned from
 * it. Each group reads the form it sits in through react-hook-form's
 * `useFormContext`, so it must render inside a `FormProvider` whose values
 * include `GitHubProjectSharedFormValues`. Ids are `<idPrefix>-<field>`.
 */
export type { ConstraintFieldsProps } from './ConstraintFields';
export { default as ConstraintFields } from './ConstraintFields';
export type { IdentityFieldsProps } from './IdentityFields';
export { default as IdentityFields } from './IdentityFields';
export { IDENTITY_FIELDS } from './identityFieldNames';
export type { LifetimeFieldProps } from './LifetimeField';
export { default as LifetimeField } from './LifetimeField';
export type { ScopesFieldProps } from './ScopesField';
export { default as ScopesField } from './ScopesField';
export { useFocusWhenEnabled } from './useFocusWhenEnabled';
