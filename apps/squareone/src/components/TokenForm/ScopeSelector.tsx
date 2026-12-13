import { Checkbox, CheckboxGroup } from '@lsst-sqre/squared';
import React from 'react';
import styles from './ScopeSelector.module.css';

export type Scope = {
  name: string;
  description: string;
};

export type ScopeSelectorProps = {
  scopes: Scope[];
  selectedScopes: string[];
  onChange: (scopes: string[]) => void;
  disabled?: boolean;
  name: string;
  /** The group's legend. Defaults to "Token scopes". */
  legend?: string;
  /** Help text beneath the legend. */
  description?: string;
  /**
   * Whether at least one scope must be chosen, which marks the legend as
   * required. Defaults to true; the caller still enforces it.
   */
  required?: boolean;
};

export default function ScopeSelector({
  scopes,
  selectedScopes,
  onChange,
  disabled,
  name,
  legend = 'Token scopes',
  description = 'Select the permissions this token should have.',
  required = true,
}: ScopeSelectorProps) {
  const handleScopeChange = (scopeName: string, checked: boolean) => {
    if (checked) {
      onChange([...selectedScopes, scopeName]);
    } else {
      onChange(selectedScopes.filter((s) => s !== scopeName));
    }
  };

  return (
    <div className={styles.container}>
      <CheckboxGroup
        legend={legend}
        description={description}
        required={required}
      >
        <div className={styles.scopeGrid}>
          {scopes.map((scope) => (
            <Checkbox
              key={scope.name}
              name={`${name}[]`}
              value={scope.name}
              label={scope.name}
              description={scope.description}
              checked={selectedScopes.includes(scope.name)}
              onCheckedChange={(checked) =>
                handleScopeChange(scope.name, checked === true)
              }
              disabled={disabled}
            />
          ))}
        </div>
      </CheckboxGroup>
    </div>
  );
}
