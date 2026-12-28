/* Fitxers per a les activitats d'importació (Tema 6 · Activitats 6). Són els mateixos que fan servir els apunts (apartat 6.6).
 * enc: utf8 o latin1 (ISO-8859-1 / Windows-1252). Generat a partir dels fitxers de prova contrastats amb MySQL 8.0. */
self.IMPORT_FITXERS = {
 "serveis_nous.csv": {
  "text": "\"nom\";\"descripcio\";\"preu\";\"tipus\";\"categoria\"\n\"Classe de ioga\";\"Sessió de ioga en grup a la terrassa, per persona.\";12.00;\"opcional\";\"Benestar\"\n\"Bany de vapor privat\";\"Ús privat del bany de vapor durant 45 minuts.\";40.00;\"premium\";\"Benestar\"\n\"Pícnic per a excursions\";\"Bossa de pícnic per persona, per encarregar el dia anterior.\";14.50;\"opcional\";\"Restauració\"\n\"Cangur\";\"Servei de cangur per hora.\";18.00;\"opcional\";\"Família\"\n\"Bressol a l'habitació\";\"Bressol per a nadons, per estada.\";0.00;\"inclòs\";\"Família\"\n\"Late check-out\";\"Sortida de l'habitació fins a les 16 h.\";25.00;\"opcional\";\"Allotjament\"\n",
  "enc": "utf8"
 },
 "clients_crm.csv": {
  "text": "codi;\"nom\";\"cognoms\";\"email\";data_alta;saldo;telefon;vip\r\nC001;\"Marta\";\"Ferrer Pons\";\"marta.ferrer@exemple.cat\";03/02/2025;1.234,50;600111222;Sí\r\nC002;\"Jordi\";\"Bosch Mir\";\"jordi.bosch@exemple.cat\";15/11/2024;89,90;;No\r\nC003;\"Àngela\";\"Riera Coll\";\"angela.riera@exemple.cat\";28/06/2026;0,00;971223344;No\r\nC004;\"Lluís\";\"Pujol Serra\";\"lluis.pujol@exemple.cat\";01/12/2025;12.500,00;655998877;Sí\r\nC005;\"Núria\";\"Gómez Vidal\";\"nuria.gomez@exemple.cat\";;45,30;NULL;No\r\nC006;\"Pere\";\"Martínez \"\"Peret\"\" Sans\";\"pere.martinez@exemple.cat\";19/09/2025;310,75;622334455;No\r\nC007;\"Aina\";\"Ramis Oliver\";\"aina.ramis@exemple.cat\";07/03/2026;2.000,00;699887766;Sí\r\nC008;\"Joan\";\"Vila Bauçà\";\"  joan.vila@exemple.cat \";22/10/2024;15,00;;No\r\n",
  "enc": "utf8"
 },
 "clients_crm_latin1.csv": {
  "text": "codi;\"nom\";\"cognoms\";\"email\";data_alta;saldo;telefon;vip\r\nC001;\"Marta\";\"Ferrer Pons\";\"marta.ferrer@exemple.cat\";03/02/2025;1.234,50;600111222;Sí\r\nC002;\"Jordi\";\"Bosch Mir\";\"jordi.bosch@exemple.cat\";15/11/2024;89,90;;No\r\nC003;\"Àngela\";\"Riera Coll\";\"angela.riera@exemple.cat\";28/06/2026;0,00;971223344;No\r\nC004;\"Lluís\";\"Pujol Serra\";\"lluis.pujol@exemple.cat\";01/12/2025;12.500,00;655998877;Sí\r\nC005;\"Núria\";\"Gómez Vidal\";\"nuria.gomez@exemple.cat\";;45,30;NULL;No\r\nC006;\"Pere\";\"Martínez \"\"Peret\"\" Sans\";\"pere.martinez@exemple.cat\";19/09/2025;310,75;622334455;No\r\nC007;\"Aina\";\"Ramis Oliver\";\"aina.ramis@exemple.cat\";07/03/2026;2.000,00;699887766;Sí\r\nC008;\"Joan\";\"Vila Bauçà\";\"  joan.vila@exemple.cat \";22/10/2024;15,00;;No\r\n",
  "enc": "latin1"
 },
 "guies.csv": {
  "text": "codi;nom;telefon;cp;tipus;actiu\n1;Xavier Coll Mir ;611200301;7001;I;Sí\n2;Catalina Pou Vich;;07400;O;No\n3;Rafel Sureda Mas;NULL;7640;P;Sí\n4;  Bel Alemany Mas;-;07500;O;S\n5;Llorenç Mulet Bover;611200305;7100;I;No\n",
  "enc": "utf8"
 },
 "promocions.txt": {
  "text": "﻿PRIM10;10;S\r\nESTIU15;15;S\r\nHIVERN5;5;N\r\nFAMILIA20;20;S\r\n",
  "enc": "utf8"
 },
 "activitats_oci.csv": {
  "text": "id,nom,descripcio,preu\n1,\"Ruta en caiac\",\"Sortida guiada, amb material inclòs\",35.00\n2,\"Tast de vins\",\"Cinc vins de la D.O. Binissalem, amb formatges\",28.50\n3,\"Cinema a la fresca\",\"Pel·lícula \"\"a la carta\"\" a la terrassa\",0.00\n4,\"Classe de cuina\",\"Coca de trempó, per a 2 persones\",42.00\n",
  "enc": "utf8"
 },
 "serveis_actualitzats.csv": {
  "text": "codi_servei;nom;preu;tipus;categoria\n2;Esmorzar bufet;17.50;opcional;Restauració\n3;Mitja pensió;39.00;opcional;Restauració\n16;Classe de pàdel;20.00;opcional;Esport\n17;Visita a les coves;30.00;opcional;Excursions\n",
  "enc": "utf8"
 },
 "hotels_nous.csv": {
  "text": "codi_hotel;nom;ciutat;categoria;nombre_habitacions\n101;Hotel Sa Torre;Llucmajor;4;45\n102;Hotel Es Molí;Deià;5;30\n103;Hostal Can Pep;Pollença;2;12\n",
  "enc": "utf8"
 },
 "clients_nous.csv": {
  "text": "codi_client;nom;cognoms;email;pais\n501;Neus;Vidal Font;neus.vidal@exemple.cat;Espanya\n502;Hans;Müller;hans.muller@exemple.de;Alemanya\n503;Claire;Petit;claire.petit@exemple.fr;França\n504;Toni;Ramis Pons;toni.ramis@exemple.cat;Espanya\n",
  "enc": "utf8"
 },
 "reserves_noves.csv": {
  "text": "codi_reserva;codi_client;codi_hotel;data_entrada;data_sortida;import_final;estat\n9001;501;101;2027-06-01;2027-06-05;820.00;confirmada\n9002;502;102;2027-06-10;2027-06-17;2450.00;confirmada\n9003;503;101;2027-07-02;2027-07-04;410.00;pendent\n9004;504;103;2027-07-15;2027-07-22;630.00;confirmada\n9005;507;102;2027-08-01;2027-08-03;700.00;pendent\n9006;502;103;2027-08-20;2027-08-25;450.00;pendent\n",
  "enc": "utf8"
 },
 "ressenyes_portal.csv": {
  "text": "id;hotel;email;data;puntuacio;comentari;recomana\r\n7001;12;alberto.lopez@yahoo.es;03/05/2026 10:15;4,5;\"Molt bona ubicació, personal amable\";Sí\r\n7002;18;  LEA.DUPONT@free.fr ;12/06/2026 21:40;5,0;\"Vistes espectaculars de la serra\";Sí\r\n7003;25;sophie.vos@gmail.com;20/06/2026 09:05;3,0;;No\r\n7004;36;client.desconegut@exemple.com;01/07/2026 18:30;2,5;\"L'aire condicionat no funcionava\";No\r\n7002;18;  LEA.DUPONT@free.fr ;12/06/2026 21:40;5,0;\"Vistes espectaculars de la serra\";Sí\r\n7005;45;karl.andersson@gmail.com;15/07/2026 12:00;4,0;\"Piscina \"\"infinita\"\", tal com deien\";Sí\r\n7006;12;miquel.garcia@hotmail.com;28/07/2026 08:45;4,5;\"Esmorzar excel·lent\";Sí\r\n7007;99;sara.sanz@gmail.com;02/08/2026 19:20;1,5;\"Hotel equivocat?\";No\r\n",
  "enc": "latin1"
 },
 "reserves_agencia.json": {
  "text": "[\n  {\n    \"localitzador\": \"BK-7F3A21\",\n    \"client\": {\n      \"nom\": \"Emma Schulz\",\n      \"email\": \"emma.schulz@example.de\",\n      \"pais\": \"DE\"\n    },\n    \"hotel\": \"PMI01\",\n    \"entrada\": \"2027-06-14\",\n    \"sortida\": \"2027-06-21\",\n    \"habitacions\": [\n      {\n        \"tipus\": \"doble\",\n        \"adults\": 2,\n        \"nens\": 1\n      }\n    ],\n    \"preu_total\": 1386.00,\n    \"pagat\": true,\n    \"observacions\": null\n  },\n  {\n    \"localitzador\": \"BK-7F3A22\",\n    \"client\": {\n      \"nom\": \"Liam O'Brien\",\n      \"email\": \"liam.obrien@example.ie\",\n      \"pais\": \"IE\"\n    },\n    \"hotel\": \"PMI01\",\n    \"entrada\": \"2027-06-15\",\n    \"sortida\": \"2027-06-18\",\n    \"habitacions\": [\n      {\n        \"tipus\": \"individual\",\n        \"adults\": 1,\n        \"nens\": 0\n      }\n    ],\n    \"preu_total\": 297.5,\n    \"pagat\": false,\n    \"observacions\": \"Arribada tard (després de les 23 h). Vol el pack \\\"Benvinguda\\\"\"\n  },\n  {\n    \"localitzador\": \"BK-7F3A23\",\n    \"client\": {\n      \"nom\": \"Martí Ferrer\",\n      \"email\": \"marti.ferrer@example.cat\",\n      \"pais\": \"ES\"\n    },\n    \"hotel\": \"CAL02\",\n    \"entrada\": \"2027-07-01\",\n    \"sortida\": \"2027-07-08\",\n    \"habitacions\": [\n      {\n        \"tipus\": \"doble\",\n        \"adults\": 2,\n        \"nens\": 0\n      },\n      {\n        \"tipus\": \"familiar\",\n        \"adults\": 2,\n        \"nens\": 2\n      }\n    ],\n    \"preu_total\": 3150.00,\n    \"pagat\": true\n  },\n  {\n    \"localitzador\": \"BK-7F3A24\",\n    \"client\": {\n      \"nom\": \"Chloé Dubois\",\n      \"email\": \"chloe.dubois@example.fr\",\n      \"pais\": \"FR\"\n    },\n    \"hotel\": \"PMI01\",\n    \"entrada\": \"2027-07-03\",\n    \"sortida\": \"2027-07-10\",\n    \"habitacions\": [\n      {\n        \"tipus\": \"suite\",\n        \"adults\": 2,\n        \"nens\": 0\n      }\n    ],\n    \"preu_total\": 2240.00,\n    \"pagat\": true,\n    \"observacions\": \"Celebració d'aniversari: cava a l'habitació\"\n  },\n  {\n    \"localitzador\": \"BK-7F3A25\",\n    \"client\": {\n      \"nom\": \"Emma Schulz\",\n      \"email\": \"emma.schulz@example.de\",\n      \"pais\": \"DE\"\n    },\n    \"hotel\": \"CAL02\",\n    \"entrada\": \"2027-08-02\",\n    \"sortida\": \"2027-08-05\",\n    \"habitacions\": [\n      {\n        \"tipus\": \"doble\",\n        \"adults\": 2,\n        \"nens\": 0\n      }\n    ],\n    \"preu_total\": \"540.00\",\n    \"pagat\": false,\n    \"observacions\": null\n  }\n]\n",
  "enc": "utf8"
 },
 "reserves_agencia.jsonl": {
  "text": "{\"localitzador\": \"BK-7F3A21\", \"client\": {\"nom\": \"Emma Schulz\", \"email\": \"emma.schulz@example.de\", \"pais\": \"DE\"}, \"hotel\": \"PMI01\", \"entrada\": \"2027-06-14\", \"sortida\": \"2027-06-21\", \"habitacions\": [{\"tipus\": \"doble\", \"adults\": 2, \"nens\": 1}], \"preu_total\": 1386.00, \"pagat\": true, \"observacions\": null}\n{\"localitzador\": \"BK-7F3A22\", \"client\": {\"nom\": \"Liam O'Brien\", \"email\": \"liam.obrien@example.ie\", \"pais\": \"IE\"}, \"hotel\": \"PMI01\", \"entrada\": \"2027-06-15\", \"sortida\": \"2027-06-18\", \"habitacions\": [{\"tipus\": \"individual\", \"adults\": 1, \"nens\": 0}], \"preu_total\": 297.5, \"pagat\": false, \"observacions\": \"Arribada tard (després de les 23 h). Vol el pack \\\"Benvinguda\\\"\"}\n{\"localitzador\": \"BK-7F3A23\", \"client\": {\"nom\": \"Martí Ferrer\", \"email\": \"marti.ferrer@example.cat\", \"pais\": \"ES\"}, \"hotel\": \"CAL02\", \"entrada\": \"2027-07-01\", \"sortida\": \"2027-07-08\", \"habitacions\": [{\"tipus\": \"doble\", \"adults\": 2, \"nens\": 0}, {\"tipus\": \"familiar\", \"adults\": 2, \"nens\": 2}], \"preu_total\": 3150.00, \"pagat\": true}\n{\"localitzador\": \"BK-7F3A24\", \"client\": {\"nom\": \"Chloé Dubois\", \"email\": \"chloe.dubois@example.fr\", \"pais\": \"FR\"}, \"hotel\": \"PMI01\", \"entrada\": \"2027-07-03\", \"sortida\": \"2027-07-10\", \"habitacions\": [{\"tipus\": \"suite\", \"adults\": 2, \"nens\": 0}], \"preu_total\": 2240.00, \"pagat\": true, \"observacions\": \"Celebració d'aniversari: cava a l'habitació\"}\n{\"localitzador\": \"BK-7F3A25\", \"client\": {\"nom\": \"Emma Schulz\", \"email\": \"emma.schulz@example.de\", \"pais\": \"DE\"}, \"hotel\": \"CAL02\", \"entrada\": \"2027-08-02\", \"sortida\": \"2027-08-05\", \"habitacions\": [{\"tipus\": \"doble\", \"adults\": 2, \"nens\": 0}], \"preu_total\": \"540.00\", \"pagat\": false, \"observacions\": null}\n",
  "enc": "utf8"
 }
};
