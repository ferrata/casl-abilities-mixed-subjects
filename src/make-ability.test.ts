import {
  AbilityBuilder,
  CreateAbility,
  createMongoAbility,
  ForcedSubject,
  InferSubjects,
  MongoAbility,
  subject as caslSubject,
  Normalize,
  ExtractSubjectType,
} from '@casl/ability'
import type { SubjectType } from '@casl/ability'

class Folder {
  constructor(public readonly workspaceId: string) {}
}

class App {
  constructor(public readonly isPublic: boolean) {}
}

type Abilities =
  | ['create' | 'read', InferSubjects<typeof Folder>]
  | ['create', InferSubjects<ForcedSubject<'App'> & { isPublic: boolean }>]

type AppAbility = MongoAbility<Abilities>
const createAppAbility = createMongoAbility as CreateAbility<AppAbility>

function subject<T extends string, P extends Record<string, unknown>>(
  type: T,
  properties: P
): ForcedSubject<T> & P {
  return caslSubject(type, { ...properties, __caslSubjectType__: type })
}

function isStringSubject(
  subject: unknown
): subject is { __caslSubjectType__: string } {
  return (
    typeof subject === 'object' &&
    subject !== null &&
    '__caslSubjectType__' in subject
  )
}

type InferredSubjects = Normalize<Abilities>[1]

function detectSubjectType(
  subject: Exclude<InferredSubjects, SubjectType>
): ExtractSubjectType<InferredSubjects> {
  if (isStringSubject(subject)) {
    return subject.__caslSubjectType__ as ExtractSubjectType<InferredSubjects>
  }

  return subject.constructor as ExtractSubjectType<InferredSubjects>
}

function makeAbility() {
  const { can, cannot, build } = new AbilityBuilder(createAppAbility)

  can('create', Folder)
  can('read', Folder, { workspaceId: 'w1' })

  can('create', 'App', { isPublic: false })
  cannot('create', 'App', { isPublic: true })

  return build({ detectSubjectType })
}

describe('type based rules', () => {
  const ability = makeAbility()

  it('work when subject is a type', async () => {
    const result = ability.can('create', Folder)
    expect(result).toBe(true)
  })

  it('work when subject is an instance', async () => {
    const result1 = ability.can('read', new Folder('w1'))
    expect(result1).toBe(true)

    const result2 = ability.can('read', new Folder('w2'))
    expect(result2).toBe(false)
  })

  it('work when subject is a string subject', async () => {
    const result1 = ability.can('create', subject('App', { isPublic: false }))
    expect(result1).toBe(true)

    const result2 = ability.can('create', subject('App', { isPublic: true }))
    expect(result2).toBe(false)
  })
})
