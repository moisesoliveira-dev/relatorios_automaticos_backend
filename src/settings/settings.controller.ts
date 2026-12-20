import { BadRequestException, Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { CreateSettingDto, UpdateSettingDto, BulkUpdateSettingsDto } from './dto/setting.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TabsGuard } from '../auth/guards/tabs.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tabs } from '../auth/decorators/tabs.decorator';
import { UserRole } from '../users/entities/user.entity';

/** O que a tela de IA administra (com validação própria) não é lido nem gravado por aqui. */
export function ehDaIa(key: string, category?: string): boolean {
    return /^(CHATBOT_|CRM_|OPENAI_)/.test(key) || !!category?.startsWith('chatbot');
}

function barrarDaIa(key: string, category?: string): void {
    if (ehDaIa(key, category)) {
        throw new BadRequestException('Esta configuração é alterada na tela de IA');
    }
}

@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard, TabsGuard)
export class SettingsController {
    constructor(private readonly settingsService: SettingsService) { }

    @Post()
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    create(@Body() createSettingDto: CreateSettingDto) {
        barrarDaIa(createSettingDto.key, createSettingDto.category);
        return this.settingsService.create(createSettingDto);
    }

    @Get()
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    async findAll() {
        const todas = await this.settingsService.getAllDecrypted();
        return todas.filter((s) => !ehDaIa(s.key, s.category));
    }

    @Get('tabs/navigation')
    @Roles(UserRole.MASTER, UserRole.ADMIN, UserRole.MANAGER, UserRole.USER)
    async getNavigationTabs(@Request() req: any) {
        return this.settingsService.getNavigationTabsForUser(req.user.sub, req.user?.role as UserRole);
    }

    @Get('category/:category')
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    async findByCategory(@Param('category') category: string) {
        const itens = await this.settingsService.findByCategory(category);
        return itens.filter((s) => !ehDaIa(s.key, s.category));
    }

    @Get(':key')
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    async findOne(@Param('key') key: string) {
        barrarDaIa(key);
        const value = await this.settingsService.findByKey(key);
        return { key, value };
    }

    @Patch(':key')
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    update(@Param('key') key: string, @Body() updateSettingDto: UpdateSettingDto) {
        barrarDaIa(key);
        return this.settingsService.update(key, updateSettingDto);
    }

    @Post('bulk')
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    async bulkUpdate(@Body() bulkUpdateDto: BulkUpdateSettingsDto) {
        bulkUpdateDto.settings.forEach((s) => barrarDaIa(s.key, (s as { category?: string }).category));
        return this.settingsService.bulkUpsert(bulkUpdateDto.settings);
    }

    @Delete(':key')
    @Roles(UserRole.MASTER, UserRole.ADMIN)
    @Tabs('configuracoes')
    remove(@Param('key') key: string) {
        barrarDaIa(key);
        return this.settingsService.delete(key);
    }

    @Post('initialize')
    @Roles(UserRole.MASTER)
    @Tabs('configuracoes')
    async initialize() {
        await this.settingsService.initializeDefaults();
        return { message: 'Configurações inicializadas com sucesso' };
    }
}
