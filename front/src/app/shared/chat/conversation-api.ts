import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../../core/config/app-config';
import { ChatMessage, Conversation } from './chat.models';

/** Appels REST du tchat (`/api/v1/conversations`). Le jeton est ajouté par l'intercepteur. */
@Injectable({ providedIn: 'root' })
export class ConversationApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(APP_CONFIG).apiUrl}/conversations`;

  /** Client : ses conversations. Agent : la file d'attente puis ses conversations. */
  list(): Observable<Conversation[]> {
    return this.http.get<Conversation[]>(this.baseUrl);
  }

  open(subject: string): Observable<Conversation> {
    return this.http.post<Conversation>(this.baseUrl, { subject });
  }

  get(id: string): Observable<Conversation> {
    return this.http.get<Conversation>(`${this.baseUrl}/${id}`);
  }

  history(id: string): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(`${this.baseUrl}/${id}/messages`);
  }

  assign(id: string): Observable<Conversation> {
    return this.http.post<Conversation>(`${this.baseUrl}/${id}/assignment`, null);
  }

  close(id: string): Observable<Conversation> {
    return this.http.post<Conversation>(`${this.baseUrl}/${id}/closure`, null);
  }
}

/** Code d'erreur métier renvoyé par le serveur (champ `code` du Problem Details), ex. `CONVERSATION_ALREADY_ASSIGNED`. */
export function errorCodeOf(error: unknown): string | null {
  if (error instanceof HttpErrorResponse) {
    const code = (error.error as { code?: unknown } | null)?.code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}
