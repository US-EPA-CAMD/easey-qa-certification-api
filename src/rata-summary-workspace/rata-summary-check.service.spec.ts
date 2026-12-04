import { Test } from '@nestjs/testing';
import { CheckCatalogService } from '@us-epa-camd/easey-common/check-catalog';
import { LoggerModule } from '@us-epa-camd/easey-common/logger';
import { RataSummaryImportDTO } from '../dto/rata-summary.dto';

import { TestSummaryWorkspaceRepository } from '../test-summary-workspace/test-summary.repository';
import { RataSummaryWorkspaceRepository } from './rata-summary-workspace.repository';
import { RataSummaryChecksService } from './rata-summary-checks.service';

import { MonitorSystem } from '../entities/workspace/monitor-system.entity';
import { TestSummaryMasterDataRelationshipRepository } from '../test-summary-master-data-relationship/test-summary-master-data-relationship.repository';
import { MonitorSystemWorkspaceRepository } from '../monitor-system-workspace/monitor-system-workspace.repository';
import { TestSummary } from '../entities/workspace/test-summary.entity';
import { TestTypeCodes } from '../enums/test-type-code.enum';
import { ReferenceMethodCode } from '../entities/workspace/reference-method-code.entity';
import { ReferenceMethodCodeRepository } from '../reference-method-code/reference-method-code.repository';
import { QAMonitorPlanWorkspaceRepository } from '../qa-monitor-plan-workspace/qa-monitor-plan.repository';
import { MonitorPlan } from '../entities/workspace/monitor-plan.entity';
import { TestSummaryImportDTO } from '../dto/test-summary.dto';
import { MonitorLocation } from '../entities/workspace/monitor-location.entity';
import { LocationWorkspaceRepository } from '../monitor-location-workspace/monitor-location.repository';

jest.mock('@us-epa-camd/easey-common/check-catalog');

const locationId = '';
const testSumId = '';
const rataSumId = '';
const MOCK_ERROR_MSG = 'MOCK_ERROR_MSG';

const monitorSystemRecord = new MonitorSystem();
monitorSystemRecord.systemTypeCode = 'FLOW';
const mp = new MonitorPlan();
const referenceMethodCode = new ReferenceMethodCode();
referenceMethodCode.parameterCode = '2F';

const location = new MonitorLocation();
location.unit;

const mockTestSumRepository = () => ({
  getTestSummaryByLocationId: jest.fn().mockResolvedValue(null),
  getTestSummaryById: jest.fn().mockResolvedValue(null),
  findOne: jest.fn().mockResolvedValue(null),
});

const mockMonitorSystemRepository = () => ({
  findOne: jest.fn().mockResolvedValue(monitorSystemRecord),
  findOneBy: jest.fn().mockResolvedValue(monitorSystemRecord),
});

const mockTestSummaryRelationshipRepository = () => ({
  getTestTypeCodesRelationships: jest
    .fn()
    .mockResolvedValue([{ testResultCode: 'PASSED' }]),
});

const mockQAMonitorPlanRepository = () => ({
  getMonitorPlanWithALowerBeginDate: jest.fn().mockResolvedValue([mp]),
});

const mockReferenceMethodCodeRepository = () => ({
  find: jest.fn().mockResolvedValue([referenceMethodCode]),
});

const mockLocationWorkspaceRepository = () => ({
  buildBaseQuery: jest.fn(),
  getLocationsByUnitStackPipeIds: jest.fn().mockResolvedValue([location]),
  getLocationById: jest.fn().mockResolvedValue(location),
});

describe('Rata Summary Check Service Test', () => {
  let service: RataSummaryChecksService;
  let repository: RataSummaryWorkspaceRepository;
  let testSumRepository: TestSummaryWorkspaceRepository;
  let monitorSystemRepository: MonitorSystemWorkspaceRepository;
  let referenceMethodCodeRepository: ReferenceMethodCodeRepository;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [LoggerModule],
      providers: [
        RataSummaryChecksService,
        {
          provide: TestSummaryMasterDataRelationshipRepository,
          useFactory: mockTestSummaryRelationshipRepository,
        },
        {
          provide: RataSummaryWorkspaceRepository,
          useFactory: () => ({
            findOne: jest.fn(),
            findBy: jest.fn().mockResolvedValue([]),
          }),
        },
        {
          provide: TestSummaryWorkspaceRepository,
          useFactory: mockTestSumRepository,
        },
        {
          provide: MonitorSystemWorkspaceRepository,
          useFactory: mockMonitorSystemRepository,
        },
        {
          provide: QAMonitorPlanWorkspaceRepository,
          useFactory: mockQAMonitorPlanRepository,
        },
        {
          provide: ReferenceMethodCodeRepository,
          useFactory: mockReferenceMethodCodeRepository,
        },
        {
          provide: LocationWorkspaceRepository,
          useFactory: mockLocationWorkspaceRepository,
        },
      ],
    }).compile();

    service = module.get(RataSummaryChecksService);
    repository = module.get(RataSummaryWorkspaceRepository);
    testSumRepository = module.get(TestSummaryWorkspaceRepository);
    monitorSystemRepository = module.get(MonitorSystemWorkspaceRepository);
    referenceMethodCodeRepository = module.get(ReferenceMethodCodeRepository);

    jest.spyOn(service, 'getMessage').mockReturnValue(MOCK_ERROR_MSG);
  });

  describe.each([
    { mode: 'import', isImport: true, isUpdate: false },
    { mode: 'screen create', isImport: false, isUpdate: false },
    { mode: 'screen update', isImport: false, isUpdate: true },
  ])('$mode mean values', ({ isImport, isUpdate }) => {
    it.each([
      { systemTypeCode: 'SO2', value: 0 },
      { systemTypeCode: 'SO2', value: -0.00001 },
      { systemTypeCode: 'HG', value: 0 },
    ])(
      'accepts $systemTypeCode mean values of $value',
      async ({ systemTypeCode, value }) => {
        const payload = Object.assign(new RataSummaryImportDTO(), {
          operatingLevelCode: 'N',
          referenceMethodCode: systemTypeCode === 'HG' ? '30B' : '6',
          meanCEMValue: value,
          meanRATAReferenceValue: value,
          co2OrO2ReferenceMethodCode: null,
          stackDiameter: null,
          stackArea: null,
          numberOfTraversePoints: null,
          calculatedWAF: null,
          defaultWAF: null,
        });
        const system = Object.assign(new MonitorSystem(), { systemTypeCode });
        const testSummary = Object.assign(new TestSummary(), {
          testTypeCode: TestTypeCodes.RATA,
          system,
        });
        const importTestSummary = Object.assign(new TestSummaryImportDTO(), {
          testTypeCode: TestTypeCodes.RATA,
          monitoringSystemId: '001',
          unitId: '01',
        });

        jest
          .spyOn(CheckCatalogService, 'formatResultMessage')
          .mockReturnValue(MOCK_ERROR_MSG);
        jest
          .spyOn(testSumRepository, 'getTestSummaryById')
          .mockResolvedValue(testSummary);
        jest
          .spyOn(monitorSystemRepository, 'findOneBy')
          .mockResolvedValue(system);
        jest.spyOn(referenceMethodCodeRepository, 'find').mockResolvedValue([
          Object.assign(new ReferenceMethodCode(), {
            parameterCode: systemTypeCode,
          }),
        ]);

        await expect(
          service.runChecks(
            locationId,
            payload,
            isImport,
            isUpdate,
            'rata-id',
            testSumId,
            [payload],
            importTestSummary,
          ),
        ).resolves.toEqual([]);
      },
    );
  });

  describe('IMPORT-30 (Result A)', () => {
    const payload = new RataSummaryImportDTO();
    (payload.referenceMethodCode = '2F'),
      (payload.co2OrO2ReferenceMethodCode = '3'),
      payload.stackDiameter == 2,
      payload.stackArea == 2,
      payload.numberOfTraversePoints == 1,
      (payload.calculatedWAF = 1),
      (payload.defaultWAF = 1);

    it('Should get Result A', async () => {
      const testSummary = new TestSummary();
      testSummary.testTypeCode = TestTypeCodes.RATA;
      testSummary.monitoringSystemRecordId = '';
      testSummary.system = new MonitorSystem();
      testSummary.system.systemTypeCode = 'NONFLOW';

      jest.spyOn(service, 'getMessage').mockReturnValue(MOCK_ERROR_MSG);

      jest.spyOn(repository, 'findOne').mockResolvedValue(null);
      jest
        .spyOn(testSumRepository, 'getTestSummaryById')
        .mockResolvedValue(testSummary);

      const testSumImportDTO = new TestSummaryImportDTO();
      testSumImportDTO.monitoringSystemId = '001';

      let errored = false;
      try {
        const results = await service.runChecks(
          locationId,
          payload,
          false,
          false,
          rataSumId,
          testSumId,
          [payload],
          testSumImportDTO,
        );
      } catch (error) {
        errored = true;
        expect(error.response.message).toEqual(MOCK_ERROR_MSG);
      }
      expect(errored).toEqual(true);
    });
  });
});
