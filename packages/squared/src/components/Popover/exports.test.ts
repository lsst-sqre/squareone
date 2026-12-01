import { describe, expect, it } from 'vitest';
import * as squared from '../../index';
import Popover from './Popover';

describe('squared package exports', () => {
  it('exports Popover and its parts from the package index', () => {
    expect(squared.Popover).toBe(Popover);
    expect(squared.Popover.Trigger).toBe(Popover.Trigger);
    expect(squared.Popover.Content).toBe(Popover.Content);
    expect(squared.Popover.Close).toBe(Popover.Close);
  });
});
