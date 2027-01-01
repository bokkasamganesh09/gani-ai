// Re-exports the correct conversation backend based on auth status
import * as dbApi from "@/lib/conversations";
import * as localApi from "@/lib/localConversations";

export type ConversationApi = typeof dbApi;

export function getApi(isLoggedIn: boolean): ConversationApi {
  return isLoggedIn ? dbApi : localApi;
}
