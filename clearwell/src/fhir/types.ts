/** The small slice of FHIR R4 this app reads. Every field is optional: real-world data is uneven. */

export interface FhirCoding {
  system?: string
  code?: string
  display?: string
}

export interface FhirCodeableConcept {
  coding?: FhirCoding[]
  text?: string
}

export interface FhirReference {
  reference?: string
  display?: string
}

export interface FhirQuantity {
  value?: number
  unit?: string
  code?: string
}

export interface FhirPeriod {
  start?: string
  end?: string
}

export interface FhirResource {
  resourceType: string
  id?: string
}

export interface FhirBundle extends FhirResource {
  resourceType: 'Bundle'
  type?: string
  entry?: { fullUrl?: string; resource?: FhirResource }[]
  link?: { relation?: string; url?: string }[]
}

export interface FhirPatient extends FhirResource {
  name?: { use?: string; text?: string; family?: string; given?: string[] }[]
  birthDate?: string
  gender?: string
}

export interface FhirCondition extends FhirResource {
  code?: FhirCodeableConcept
  clinicalStatus?: FhirCodeableConcept
  verificationStatus?: FhirCodeableConcept
  category?: FhirCodeableConcept[]
  onsetDateTime?: string
  onsetPeriod?: FhirPeriod
  abatementDateTime?: string
  abatementPeriod?: FhirPeriod
  recordedDate?: string
}

export interface FhirObservation extends FhirResource {
  status?: string
  category?: FhirCodeableConcept[]
  code?: FhirCodeableConcept
  effectiveDateTime?: string
  effectivePeriod?: FhirPeriod
  effectiveInstant?: string
  issued?: string
  valueQuantity?: FhirQuantity
  valueString?: string
  valueInteger?: number
  valueCodeableConcept?: FhirCodeableConcept
  interpretation?: FhirCodeableConcept[]
  referenceRange?: { low?: FhirQuantity; high?: FhirQuantity; text?: string }[]
  component?: { code?: FhirCodeableConcept; valueQuantity?: FhirQuantity }[]
}

export interface FhirDosage {
  text?: string
  patientInstruction?: string
  asNeededBoolean?: boolean
  asNeededCodeableConcept?: FhirCodeableConcept
  timing?: {
    code?: FhirCodeableConcept
    repeat?: {
      frequency?: number
      period?: number
      periodUnit?: string
      when?: string[]
      timeOfDay?: string[]
      dayOfWeek?: string[]
      boundsPeriod?: FhirPeriod
    }
  }
}

export interface FhirMedicationRequest extends FhirResource {
  status?: string
  intent?: string
  medicationCodeableConcept?: FhirCodeableConcept
  medicationReference?: FhirReference
  authoredOn?: string
  requester?: FhirReference
  reasonCode?: FhirCodeableConcept[]
  dosageInstruction?: FhirDosage[]
  dispenseRequest?: {
    quantity?: FhirQuantity
    expectedSupplyDuration?: FhirQuantity
    numberOfRepeatsAllowed?: number
    validityPeriod?: FhirPeriod
  }
}

export interface FhirMedicationStatement extends FhirResource {
  status?: string
  medicationCodeableConcept?: FhirCodeableConcept
  medicationReference?: FhirReference
  effectiveDateTime?: string
  effectivePeriod?: FhirPeriod
  dateAsserted?: string
  reasonCode?: FhirCodeableConcept[]
  dosage?: FhirDosage[]
}

export interface FhirMedicationDispense extends FhirResource {
  status?: string
  medicationCodeableConcept?: FhirCodeableConcept
  medicationReference?: FhirReference
  authorizingPrescription?: FhirReference[]
  whenHandedOver?: string
  whenPrepared?: string
  daysSupply?: FhirQuantity
  quantity?: FhirQuantity
}

export interface FhirMedication extends FhirResource {
  code?: FhirCodeableConcept
}

export interface FhirImmunization extends FhirResource {
  status?: string
  vaccineCode?: FhirCodeableConcept
  occurrenceDateTime?: string
}

export interface FhirProcedure extends FhirResource {
  status?: string
  code?: FhirCodeableConcept
  performedDateTime?: string
  performedPeriod?: FhirPeriod
}

export interface FhirDiagnosticReport extends FhirResource {
  status?: string
  code?: FhirCodeableConcept
  effectiveDateTime?: string
  effectivePeriod?: FhirPeriod
  issued?: string
}

export interface FhirAppointment extends FhirResource {
  status?: string
  description?: string
  serviceType?: FhirCodeableConcept[]
  appointmentType?: FhirCodeableConcept
  start?: string
  end?: string
  patientInstruction?: string
  participant?: { actor?: FhirReference }[]
}

export interface FhirAllergyIntolerance extends FhirResource {
  clinicalStatus?: FhirCodeableConcept
  verificationStatus?: FhirCodeableConcept
  code?: FhirCodeableConcept
  reaction?: { manifestation?: FhirCodeableConcept[] }[]
}

export const SYSTEMS = {
  loinc: 'http://loinc.org',
  snomed: 'http://snomed.info/sct',
  icd10: 'http://hl7.org/fhir/sid/icd-10-cm',
  rxnorm: 'http://www.nlm.nih.gov/research/umls/rxnorm',
  cvx: 'http://hl7.org/fhir/sid/cvx',
  cpt: 'http://www.ama-assn.org/go/cpt',
  ucum: 'http://unitsofmeasure.org',
} as const
