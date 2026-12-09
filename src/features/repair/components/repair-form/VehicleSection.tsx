import { useEffect, useMemo, useRef, useState } from 'react';
import { useWatch, type UseFormClearErrors, type UseFormSetValue } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { GarageOption, VehicleOption } from '../../../../lib/api/vrmsConfigApi';
import type { OptionList } from '../../hooks/useRepairFormOptions';
import { type RepairFormControl, type RepairFormInput } from '../../lib/repairFormSchema';
import { FieldRow, FormSection } from '../../../../components/shared/FormSection';
import type { VehicleSummaryState } from '../../hooks/useVehicleSummary';
import type { VehicleScheduleState } from '../../hooks/useVehicleSchedule';
import { UpcomingTripsList } from '../trips/UpcomingTripsList';
import { NO_GARAGE_MESSAGE } from '../../../garages/NoGarageNotice';
import { useGaragePicker } from '../../../garages/useGaragePicker';
import { prefillVehicleGarage } from '../../lib/formGarages';
import { DriverField } from './DriverField';
import { VehicleCard } from './VehicleCard';
import { FieldSkeleton, ListError } from './RepairFormParts';
import { RegisterRequests } from './RegisterRequests';

interface VehicleSectionProps {
  control: RepairFormControl;
  vehicles: OptionList<VehicleOption>;
  garages: OptionList<GarageOption>;
  setValue: UseFormSetValue<RepairFormInput>;
  clearErrors: UseFormClearErrors<RepairFormInput>;
  summary: VehicleSummaryState;
  /** Spec 0029, AC-16: the picked truck's upcoming trips from BMS, to weigh the priority. */
  trips: VehicleScheduleState;
  /** Spec 0029, AC-8: opened from a VMMS referral, so the driver may stay empty. */
  driverOptional?: boolean;
}

// Spec 0029, AC-5: the trucks come from VMMS, so a missing one is VMMS's to add
const NOT_IN_VMMS = 'Not in VMMS yet. Ask VMMS to add it below.';

export function VehicleSection({
  control,
  vehicles,
  garages,
  setValue,
  clearErrors,
  summary,
  trips,
  driverOptional,
}: VehicleSectionProps) {

  const { noGarage } = useGaragePicker();
  // Spec 0046, AC-19: once the user chooses a garage by hand, picking a truck stops overwriting it
  const garagePickedByHand = useRef(false);
  const fillGarageForVehicle = (nextPlate: string) => {
    const vehicle = (vehicles.data ?? []).find((v) => v.plateNumber === nextPlate);
    const nextGarage = prefillVehicleGarage({
      vehicleGarage: vehicle?.garage,
      allowedGarages: garages.data,
      pickedByHand: garagePickedByHand.current,
    });
    if (nextGarage) {
      setValue('garageLocation', nextGarage, { shouldDirty: true, shouldValidate: false });
      clearErrors('garageLocation');
    }
  };

  // A truck already in repair has its open ticket, so it shows only when searched for by plate or
  // model; the list itself offers the trucks that can take a new ticket
  const [vehicleSearch, setVehicleSearch] = useState('');
  const plate = useWatch({ control, name: 'vehiclePlate' });
  const vehicleOptions = useMemo<ComboboxOption[]>(
    () =>
      (vehicles.data ?? [])
        .filter((v) => v.status !== 'UNDER_REPAIR' || vehicleSearch.trim() !== '' || v.plateNumber === plate)
        .map((v) => ({
        value: v.plateNumber,
        label: v.plateNumber,
        description: v.model,
        keywords: [v.model],
        badge:
          v.status === 'UNDER_REPAIR' ? (
            <Badge variant="outline" className="border-highlight bg-highlight/15 text-foreground">
              Under repair
            </Badge>
          ) : v.status === 'UNDER_MAINTENANCE' ? (
            // Spec 0029, AC-5: shown, never blocking
            <StatusBadge status={v.status} />
          ) : undefined,
      })),
    [vehicles.data, vehicleSearch, plate],
  );

  // Spec 0029 (child 0005), AC-31: an empty reading starts at VMMS's, once per picked truck
  const odometer = useWatch({ control, name: 'odometerReading' });
  const prefilledFor = useRef<string | null>(null);
  const picked = summary.summary;
  useEffect(() => {
    if (!picked || prefilledFor.current === picked.id) return;
    prefilledFor.current = picked.id;
    if (!odometer && picked.vmmsOdometer) setValue('odometerReading', String(picked.vmmsOdometer), { shouldValidate: true });
  }, [picked, odometer, setValue]);

  const noVehicles = vehicles.data?.length === 0;
  const noGarages = garages.data?.length === 0;

  return (
    <FormSection title="Vehicle">
      <FieldRow>
        <div className="flex flex-col gap-2">
          {vehicles.loading ? (
            <FieldSkeleton label="Vehicle" />
          ) : (
            <FormField
              control={control}
              name="vehiclePlate"
              label="Vehicle"
              required
              description={noVehicles ? NOT_IN_VMMS : undefined}
              render={({ field, controlProps }) => (
                <Combobox
                  {...controlProps}
                  ref={field.ref}
                  options={vehicleOptions}
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    fillGarageForVehicle(next);
                  }}
                  onBlur={field.onBlur}
                  onSearchChange={setVehicleSearch}
                  placeholder="Choose a vehicle"
                  searchPlaceholder="Search by plate or model"
                  emptyText={NOT_IN_VMMS}
                />
              )}
            />
          )}
          {vehicles.failed && (
            <ListError message="Couldn’t load vehicles." retrying={vehicles.retrying} onRetry={vehicles.retry} />
          )}
          {/* Spec 0029 (child 0005), AC-32: only while no truck is picked */}
          {!plate && <RegisterRequests
            garages={garages.data ?? []}
            plates={(vehicles.data ?? []).map((v) => v.plateNumber)}
            onUse={(next) => {
              setValue('vehiclePlate', next, { shouldDirty: true, shouldValidate: true });
              fillGarageForVehicle(next);
            }}
          />}
        </div>

        <VehicleCard state={summary} />

        {(trips.loading || trips.trips) && (
          <section aria-label="Upcoming trips in BMS" className="flex flex-col gap-2 sm:col-span-2">
            <h3 className="text-caption font-medium text-muted-foreground">Upcoming trips in BMS</h3>
            <UpcomingTripsList state={trips} />
          </section>
        )}

        <DriverField control={control} setValue={setValue} clearErrors={clearErrors} optional={driverOptional} />

        <div className="flex flex-col gap-2">
          {garages.loading ? (
            <FieldSkeleton label="Garage location" />
          ) : (
            <FormField
              control={control}
              name="garageLocation"
              label="Garage location"
              required
              description={noGarages ? (noGarage ? NO_GARAGE_MESSAGE : 'No garages are set up yet.') : undefined}
              render={({ field, controlProps }) => {
                const names = (garages.data ?? []).map((g) => g.name);
                // Keep a garage that dropped off the list visible, so its error has context (AC-20).
                const stale = field.value && !names.includes(field.value) ? field.value : null;
                return (
                  <Select
                    name={field.name}
                    value={field.value}
                    onValueChange={(next) => {
                      garagePickedByHand.current = true;
                      field.onChange(next);
                    }}
                  >
                    <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="w-full">
                      <SelectValue placeholder="Choose a garage" />
                    </SelectTrigger>
                    <SelectContent>
                      {stale && (
                        <SelectItem value={stale} disabled>
                          {stale}
                        </SelectItem>
                      )}
                      {(garages.data ?? []).map((g) => (
                        <SelectItem key={g.id} value={g.name}>
                          {g.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              }}
            />
          )}
          {garages.failed && (
            <ListError message="Couldn’t load garages." retrying={garages.retrying} onRetry={garages.retry} />
          )}
        </div>

        <FormField
          control={control}
          name="odometerReading"
          label="Odometer reading"
          description={odometerHint(summary.summary)}
          required
          render={({ field, controlProps }) => (
            <div className="relative">
              <Input
                {...field}
                {...controlProps}
                inputMode="numeric"
                autoComplete="off"
                placeholder="123456"
                className="pr-12"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-body text-muted-foreground"
              >
                km
              </span>
            </div>
          )}
        />
      </FieldRow>
    </FormSection>
  );
}

/** The odometer's hint: VMMS's reading (the floor, spec 0029 child 0005, AC-31), else the last one. */
function odometerHint(summary: VehicleSummaryState['summary']): string | undefined {
  if (!summary) return undefined;
  if (summary.vmmsOdometer) return `VMMS reads ${summary.vmmsOdometer.toLocaleString('en-US')} km; it can’t go lower.`;
  return summary.lastOdometer > 0 ? `Last reading ${summary.lastOdometer.toLocaleString('en-US')} km` : undefined;
}
