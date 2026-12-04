export async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ошибка HTTP ${response.status}`);
  return body;
}
export const libraryBase = (adventureId: string | null) => adventureId ? `/api/adventures/${adventureId}` : "/api/library";
export const libraryUrl = (adventureId: string | null) => adventureId ? `${libraryBase(adventureId)}/library` : "/api/library";
