@echo off
cd /d "%~dp0"
if not exist runtime mkdir runtime
type nul > runtime\STOP
