{{-- Shared by programs.create and programs.edit. Expects $program. --}}
@csrf

<div>
    <label for="code" class="form-label">Code</label>
    <input id="code" name="code" type="text" value="{{ old('code', $program->code) }}" maxlength="20" required placeholder="BSIT" class="form-input">
    @error('code') <p class="form-error">{{ $message }}</p> @enderror
</div>

<div>
    <label for="name" class="form-label">Name</label>
    <input id="name" name="name" type="text" value="{{ old('name', $program->name) }}" maxlength="120" required class="form-input">
    @error('name') <p class="form-error">{{ $message }}</p> @enderror
</div>
