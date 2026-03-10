import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { SitesModule } from './modules/sites/sites.module';
import { WorkersModule } from './modules/workers/workers.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { MaterialsModule } from './modules/materials/materials.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SitesModule,
    WorkersModule,
    AttendanceModule,
    PayrollModule,
    MaterialsModule,
  ],
})
export class AppModule {}
