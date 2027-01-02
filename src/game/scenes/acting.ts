import { useChat } from '../../state/chat'
import type { Expression } from '../people3d/expressions'
import { chatFace } from '../people3d/mode'
import { isSpeaking } from '../speech'
import type { CastId } from './cast'
import { saying, sceneOf, stepNow, useScene } from './director'
import { scenePerson } from './people'

/** How someone in a scene looks right now: talking and making faces with
 *  their lines or, in a live part, with the chat. `rest`: otherwise. */
export function acting(who: CastId, rest: Expression = 'neutral') {
  const step = stepNow()
  if (step?.live !== undefined) {
    if ((sceneOf(useScene.getState().id)?.parts[step.live].who ?? 'chiemi') !== who) return { expression: rest, talking: false }
    const chat = useChat.getState().chat
    const expression: Expression = chatFace.id === scenePerson(who).id && chatFace.expression !== 'neutral' ? chatFace.expression : 'happy'
    return { expression, talking: !!chat && !chat.thinking && isSpeaking() }
  }
  return { expression: step?.who === who ? (step.face ?? 'happy') : rest, talking: saying(who) }
}
