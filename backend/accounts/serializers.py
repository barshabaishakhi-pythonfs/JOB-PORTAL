import re

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User

PHONE_RE = re.compile(r"^\+?[0-9 ()-]{7,20}$")


def validate_phone_number(value):
    if value and not PHONE_RE.match(value):
        raise serializers.ValidationError("Enter a valid phone number.")
    return value


class UserSerializer(serializers.ModelSerializer):
    """The signed-in user's own profile. Email and role cannot be changed here."""

    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "company_name", "phone", "date_joined"]
        read_only_fields = ["id", "email", "date_joined"]

    def get_role(self, obj):
        return "admin" if obj.is_admin_role else obj.role

    def validate_phone(self, value):
        return validate_phone_number(value)

    def validate(self, attrs):
        user = self.instance
        if user and user.role == User.Role.RECRUITER:
            if not attrs.get("company_name", user.company_name).strip():
                raise serializers.ValidationError(
                    {"company_name": "Company name is required for recruiters."}
                )
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    # Administrators can never be created through public registration.
    role = serializers.ChoiceField(
        choices=[User.Role.SEEKER, User.Role.RECRUITER], default=User.Role.SEEKER
    )

    class Meta:
        model = User
        fields = ["email", "full_name", "password", "role", "company_name", "phone"]

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone(self, value):
        return validate_phone_number(value)

    def validate(self, attrs):
        role = attrs.get("role", User.Role.SEEKER)
        if role == User.Role.RECRUITER and not attrs.get("company_name", "").strip():
            raise serializers.ValidationError(
                {"company_name": "Company name is required for recruiters."}
            )
        if role == User.Role.SEEKER:
            attrs["company_name"] = ""
        candidate = User(email=attrs["email"], full_name=attrs["full_name"])
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                return User.objects.create_user(**validated_data)
        except IntegrityError:
            raise serializers.ValidationError(
                {"email": "An account with this email already exists."}
            )


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        attrs[self.username_field] = attrs[self.username_field].strip().lower()
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class AdminUserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "company_name", "is_active", "date_joined"]
        read_only_fields = ["id", "email", "company_name", "date_joined"]

    def get_role(self, obj):
        return "admin" if obj.is_admin_role else obj.role
