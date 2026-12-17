import { validateSync } from 'class-validator';
import { CheckCatalogService } from '@us-epa-camd/easey-common/check-catalog';

import { RataSummaryBaseDTO, RataSummaryImportDTO } from './rata-summary.dto';

jest.mock('@us-epa-camd/easey-common/check-catalog');

describe.each([
  { mode: 'screen', DTO: RataSummaryBaseDTO },
  { mode: 'import', DTO: RataSummaryImportDTO },
])('RATA summary $mode validation', ({ DTO }) => {
  beforeEach(() => {
    jest
      .spyOn(CheckCatalogService, 'formatResultMessage')
      .mockImplementation((check) => check);
  });

  it.each([0, -0.00001, 0.00001])('accepts mean values of %s', (value) => {
    const payload = Object.assign(new DTO(), {
      meanCEMValue: value,
      meanRATAReferenceValue: value,
    });

    const errors = validateSync(payload).filter((error) =>
      ['meanCEMValue', 'meanRATAReferenceValue'].includes(error.property),
    );

    expect(errors).toEqual([]);
  });

  it.each([
    { value: null, constraint: 'isNotEmpty' },
    { value: undefined, constraint: 'isNotEmpty' },
    { value: '0', constraint: 'isNumber' },
    { value: 0.000001, constraint: 'isNumber' },
    { value: -10000000000, constraint: 'IsInRange' },
    { value: 10000000000, constraint: 'IsInRange' },
  ])(
    'rejects mean values of $value with $constraint',
    ({ value, constraint }) => {
      const payload = Object.assign(new DTO(), {
        meanCEMValue: value,
        meanRATAReferenceValue: value,
      });

      const errors = validateSync(payload);

      for (const property of ['meanCEMValue', 'meanRATAReferenceValue']) {
        expect(errors).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              property,
              constraints: expect.objectContaining({
                [constraint]: expect.any(String),
              }),
            }),
          ]),
        );
      }
    },
  );
});
