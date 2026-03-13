import { Module } from '@nestjs/common';
import { SitesController } from './sites.controller';
import { SitesService } from './sites.service';
import { SitesCoreService } from './sites-core.service';
import { SiteCostService } from './site-cost.service';
import { SiteExpensesService } from './site-expenses.service';
import { SiteNotesService } from './site-notes.service';

@Module({
  controllers: [SitesController],
  providers: [SitesService, SitesCoreService, SiteCostService, SiteExpensesService, SiteNotesService],
  exports: [SitesService],
})
export class SitesModule {}
