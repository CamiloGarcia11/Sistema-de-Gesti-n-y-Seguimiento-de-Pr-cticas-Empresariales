import prisma from '@/lib/prisma';

export type RepresentativeData = {
  fullName: string;
  documentType: string;
  documentNumber: string;
  positionTitle: string;
  resolutionNumber: string;
  supportDocumentUrl: string;
  isActive: boolean;
  isPrimary: boolean;
  startDate: Date;
  endDate: Date | null;
};

export class UniversityRepresentativeRepository {
  async findMany(params: { includeInactive?: boolean; search?: string } = {}) {
    const now = new Date();
    return prisma.universityRepresentative.findMany({
      where: {
        AND: [
          ...(params.includeInactive
            ? []
            : [
                {
                  isActive: true,
                  startDate: { lte: now },
                  OR: [{ endDate: null }, { endDate: { gte: now } }],
                },
              ]),
          ...(params.search
            ? [
                {
                  OR: [
                    { fullName: { contains: params.search, mode: 'insensitive' as const } },
                    { documentNumber: { contains: params.search, mode: 'insensitive' as const } },
                    { positionTitle: { contains: params.search, mode: 'insensitive' as const } },
                  ],
                },
              ]
            : []),
        ],
      },
      orderBy: [{ isPrimary: 'desc' }, { startDate: 'desc' }, { fullName: 'asc' }],
    });
  }

  findById(id: string) {
    return prisma.universityRepresentative.findUnique({ where: { id } });
  }

  async hasAgreements(id: string): Promise<boolean> {
    return (await prisma.agreement.count({ where: { universityRepresentativeId: id } })) > 0;
  }

  create(data: RepresentativeData) {
    return prisma.$transaction(async (transaction) => {
      if (data.isPrimary) {
        await transaction.universityRepresentative.updateMany({
          where: { isPrimary: true, isActive: true },
          data: { isPrimary: false },
        });
      }

      return transaction.universityRepresentative.create({ data });
    });
  }

  update(id: string, data: Partial<RepresentativeData>) {
    return prisma.$transaction(async (transaction) => {
      if (data.isPrimary) {
        await transaction.universityRepresentative.updateMany({
          where: { isPrimary: true, isActive: true, id: { not: id } },
          data: { isPrimary: false },
        });
      }

      return transaction.universityRepresentative.update({
        where: { id },
        data: {
          ...data,
          ...(data.isActive === false ? { isPrimary: false } : {}),
        },
      });
    });
  }
}

export const universityRepresentativeRepository = new UniversityRepresentativeRepository();
