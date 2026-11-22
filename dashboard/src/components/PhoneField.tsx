import { useEffect, useId, useRef } from "react";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import PhoneInputModule from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";

const isPhoneInputComponent = (
  value: unknown,
): value is typeof PhoneInputModule => typeof value === "function";

function resolvePhoneInput(module: unknown) {
  const component =
    typeof module === "object" && module !== null && "default" in module
      ? module.default
      : module;

  if (!isPhoneInputComponent(component)) {
    throw new TypeError("Le composant de saisie du téléphone est invalide.");
  }

  return component;
}

const PhoneInput = resolvePhoneInput(PhoneInputModule);

interface PhoneFieldProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
}

export default function PhoneField({
  name,
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  error = false,
  helperText = " ",
}: PhoneFieldProps) {
  const inputId = useId();
  const phoneInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    phoneInputRef.current?.setCustomValidity(
      required && !/^\d{8,15}$/.test(value)
        ? "Saisissez un numéro de téléphone valide."
        : "",
    );
  }, [required, value]);

  return (
    <FormControl fullWidth required={required} disabled={disabled} error={error}>
      <FormLabel htmlFor={inputId} sx={{ mb: 0.75 }}>
        {label}
      </FormLabel>
      <PhoneInput
        country="cm"
        preferredCountries={["cm", "fr"]}
        enableSearch
        countryCodeEditable={false}
        value={value}
        onChange={onChange}
        disabled={disabled}
        inputProps={{
          id: inputId,
          name,
          ref: phoneInputRef,
          required,
          disabled,
          autoComplete: "tel",
          "aria-label": label,
        }}
        containerStyle={{ width: "100%" }}
        inputStyle={{
          width: "100%",
          height: 56,
          borderColor: error ? "#d32f2f" : "rgba(0, 0, 0, 0.23)",
          fontSize: 16,
          backgroundColor: disabled ? "rgba(0, 0, 0, 0.06)" : "#fff",
        }}
        buttonStyle={{ backgroundColor: disabled ? "#f2f2f2" : "#fff" }}
      />
      <FormHelperText>{helperText}</FormHelperText>
    </FormControl>
  );
}
