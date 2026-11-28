import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { Property } from './DataTypeService';

describe('property cardinality', () => {
  it.each([
    ['a Flow translator', { referenced: true, $ref: { name: 'Translator', namespace: 'Setup' } }, true, false],
    ['a collection of references', { referenced: true, type: 'array' }, true, true],
    ['an embedded collection', { referenced: false, type: 'array' }, false, true],
  ])('classifies %s without conflating references and arrays', async (_name, propertySchema, referenced, many) => {
    const property = new Property({ propertySchema });
    expect(await firstValueFrom(property.isReferenced())).toBe(referenced);
    expect(await firstValueFrom(property.isMany())).toBe(many);
  });
});
