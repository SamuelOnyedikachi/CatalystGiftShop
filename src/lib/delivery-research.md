# Delivery address audit

All 252 country/region entries in the existing address snapshot were compared with Google's live libaddressinput endpoint. Every request succeeded; all existing field rules, region lists and postal expressions matched. Thirteen non-African destinations also provide a Latin-script format now used for review messages. African destinations remain excluded from checkout.

## Sources
- Dataset and meaning of fields: https://github.com/google/libaddressinput/wiki/AddressValidationMetadata
- Country endpoint: https://chromium-i18n.appspot.com/ssl-address/data/{country-code}
- US ZIP/ZIP+4: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/usaEn.pdf
- Canadian postcode spacing: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/canEn.pdf
- UK postcode patterns: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/gbrEn.pdf
- Japan address layout: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/jpnEn.pdf
- China address layout: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/chnEn.pdf
- South Korea postal codes: https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/korEn.pdf

## Customs IDs (owner request, matching AliExpress order rules)
Rules live in customs-ids.ts. Required: BR CPF/CNPJ, CL RUT, KR PCCC, TR T.C. Kimlik, IL Teudat Zehut, MX RFC/CURP, PE DNI/RUC, AR CUIL/CUIT/DNI, OM civil/tax ID. Optional: RU INN. Check digits are validated where the scheme defines them.
- AliExpress dropshipping customs list: https://help.dsers.com/dropship-internationally-meet-special-customs-clearance-requirements/
- Customs ID formats: https://www.forward2me.com/help/tax-id-requirements-for-customs/ and https://passportglobal.com/countries-requiring-consumer-id/

## Limits
This verifies the configured fields against postal metadata, not every recipient address, regional/postcode correspondence, courier requirements or actual AliExpress shipping coverage. Format/check-digit validation does not confirm an ID is registered to the recipient. Passport details are never collected in the public form. IDs travel only in the WhatsApp delivery request and are not stored by the shop.