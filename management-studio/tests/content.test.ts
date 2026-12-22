import { describe, it, expect } from 'vitest';
import { content } from './helpers';
import { validateContent } from '../src/engine/validate';

describe('contenu', () => {
  it('est structurellement valide', () => {
    expect(validateContent(content)).toEqual([]);
  });
});
