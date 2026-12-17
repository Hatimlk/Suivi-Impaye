python .guide/make.py
$pop="$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\poppler\Library\bin\pdftoppm.exe"
& $pop -singlefile -scale-to 2000 -png Guide-installation-PROGAD.pdf Guide-installation-PROGAD
& $pop -singlefile -scale-to 920 -png Guide-installation-PROGAD.pdf .guide/preview
