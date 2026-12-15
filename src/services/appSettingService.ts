import { prisma } from "../lib/prisma";

export class AppSettingService {
  async getBoolean(key: string, defaultValue = true): Promise<boolean> {
    const setting = await prisma.appSetting.findUnique({ where: { key } });
    if (!setting) return defaultValue;
    return setting.value === "true";
  }

  async setBoolean(key: string, value: boolean): Promise<boolean> {
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: value ? "true" : "false" },
      update: { value: value ? "true" : "false" }
    });
    return value;
  }
}
