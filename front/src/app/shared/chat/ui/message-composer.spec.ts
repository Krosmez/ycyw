import { ComponentFixture, TestBed } from '@angular/core/testing';

import { axeViolations } from '../../../../testing/axe';
import { MessageComposer } from './message-composer';

describe('MessageComposer', () => {
  let fixture: ComponentFixture<MessageComposer>;
  let sent: string[];
  let textarea: HTMLTextAreaElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(MessageComposer);
    sent = [];
    fixture.componentInstance.send.subscribe((text) => sent.push(text));
    await fixture.whenStable();
    textarea = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
  });

  function type(text: string): void {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
  }

  function pressEnter(shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: 'Enter', shiftKey, cancelable: true });
    textarea.dispatchEvent(event);
    return event;
  }

  it('envoie le texte avec la touche Entrée, puis vide le champ', () => {
    type('  Bonjour  ');

    const event = pressEnter();

    expect(sent).toEqual(['Bonjour']);
    expect(event.defaultPrevented).toBe(true);
    expect(textarea.value).toBe('');
  });

  it('passe à la ligne avec Maj + Entrée, sans envoyer', () => {
    type('Ligne 1');

    const event = pressEnter(true);

    expect(sent).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('n’envoie pas un message vide', () => {
    type('   ');
    pressEnter();

    expect(sent).toEqual([]);
  });

  it('a un libellé et limite la longueur à 2 000 caractères', () => {
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('mat-label')?.textContent).toContain('Votre message');
    expect(textarea.getAttribute('maxlength')).toBe('2000');
  });

  it('revient dans le champ après un clic sur « Envoyer »', () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    type('Bonjour');
    button.focus();

    button.click();

    expect(sent).toEqual(['Bonjour']);
    expect(document.activeElement).toBe(textarea);
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    expect(await axeViolations(fixture.nativeElement)).toEqual([]);
  });
});
